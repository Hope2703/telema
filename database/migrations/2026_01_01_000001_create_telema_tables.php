<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hospitals', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->string('province_code', 5)->index();
            $t->string('city');
            $t->decimal('lat', 9, 6);
            $t->decimal('lng', 9, 6);
            $t->string('phone', 30)->nullable();
            // Date de la dernière information reçue : sert à griser les données anciennes.
            $t->timestampTz('last_update_at')->nullable();
            $t->timestamps();
        });

        Schema::table('users', fn (Blueprint $t) => $t->foreign('hospital_id')->references('id')->on('hospitals'));

        Schema::create('machines', function (Blueprint $t) {
            $t->id();
            $t->foreignId('hospital_id')->constrained();
            $t->string('type', 30)->index();
            $t->string('name');
            $t->string('brand');
            $t->string('model');
            $t->string('serial')->nullable();
            $t->string('service');
            $t->string('token', 40)->unique();
            $t->string('short_code', 8)->unique();
            $t->string('status', 20)->default('in_service')->index();
            $t->boolean('under_watch')->default(false);
            $t->date('commissioned_on')->nullable();
            $t->timestampTz('retired_at')->nullable();
            $t->string('retired_reason')->nullable();
            $t->unsignedSmallInteger('maintenance_every_days')->nullable();
            $t->date('next_maintenance_on')->nullable()->index();
            $t->date('maintenance_reminded_for')->nullable();
            $t->timestamps();
            $t->unique(['hospital_id', 'serial']);
            $t->index(['hospital_id', 'type', 'status']);
        });

        // Périodes d'état : la disponibilité se calcule dessus, sans relire tout le journal.
        Schema::create('machine_states', function (Blueprint $t) {
            $t->id();
            $t->foreignId('machine_id')->constrained()->cascadeOnDelete();
            $t->string('status', 20);
            $t->timestampTz('started_at');
            $t->timestampTz('ended_at')->nullable();
            $t->index(['machine_id', 'started_at']);
        });

        Schema::create('incidents', function (Blueprint $t) {
            $t->id();
            $t->string('ref', 12)->unique();
            $t->foreignId('machine_id')->constrained();
            $t->foreignId('hospital_id')->constrained();
            $t->string('status', 20)->index();
            $t->string('severity', 10);
            $t->string('symptom', 20);
            $t->foreignId('assigned_to')->nullable()->constrained('users');
            $t->timestampTz('first_reported_at');
            $t->timestampTz('accepted_at')->nullable();
            $t->timestampTz('repaired_at')->nullable();
            $t->timestampTz('verified_at')->nullable();
            $t->timestampTz('closed_at')->nullable();
            $t->string('rejected_reason')->nullable();
            $t->timestampTz('escalated_manager_at')->nullable();
            $t->timestampTz('escalated_agency_at')->nullable();
            // Augmente à chaque action : permet de détecter une action préparée hors ligne sur un état dépassé.
            $t->unsignedInteger('version')->default(1);
            $t->timestamps();
            $t->index(['hospital_id', 'status']);
        });
        // Une seule panne ouverte par machine, garantie par la base.
        DB::statement("create unique index incidents_one_open_per_machine on incidents (machine_id) where status not in ('verified','rejected')");

        Schema::create('photos', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignId('incident_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->string('path');
            $t->unsignedInteger('size');
            $t->timestampTz('created_at');
        });

        Schema::create('reports', function (Blueprint $t) {
            $t->id();
            // Identifiant créé sur le téléphone : la clé du « zéro doublon ».
            $t->uuid('client_uuid')->unique();
            $t->foreignId('incident_id')->constrained()->cascadeOnDelete();
            $t->uuid('device_id')->nullable();
            $t->string('severity', 10);
            $t->string('symptom', 20);
            $t->string('comment', 500)->nullable();
            $t->foreignUuid('photo_id')->nullable()->constrained('photos')->nullOnDelete();
            $t->string('locale', 5)->default('fr');
            $t->timestampTz('reported_at');
            $t->timestampTz('received_at');
            $t->unique(['incident_id', 'device_id']);
        });

        // Journal : qui, quoi, quand. Aussi la source du passeport de la machine.
        Schema::create('journal', function (Blueprint $t) {
            $t->id();
            $t->foreignId('hospital_id')->constrained();
            $t->foreignId('machine_id')->nullable()->constrained();
            $t->foreignId('incident_id')->nullable()->constrained();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->string('actor');
            $t->string('type', 40);
            $t->string('from_status', 20)->nullable();
            $t->string('to_status', 20)->nullable();
            $t->jsonb('data')->nullable();
            $t->uuid('client_uuid')->nullable()->unique();
            $t->timestampTz('happened_at')->index();
            $t->timestampTz('recorded_at');
            $t->index(['machine_id', 'happened_at']);
            $t->index(['incident_id', 'happened_at']);
            $t->index(['hospital_id', 'happened_at']);
        });
        DB::unprepared(<<<'SQL'
            create or replace function telema_journal_locked() returns trigger language plpgsql as $$
            begin
                raise exception 'Le journal ne peut pas être modifié.';
            end $$;
            create trigger journal_locked before update or delete on journal
                for each row execute function telema_journal_locked();
        SQL);

        Schema::create('conflicts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('incident_id')->constrained()->cascadeOnDelete();
            $t->foreignId('hospital_id')->constrained();
            $t->foreignId('user_id')->constrained();
            $t->string('submitted_status', 20);
            $t->string('current_status', 20);
            $t->string('note', 1000)->nullable();
            $t->uuid('client_uuid')->unique();
            $t->timestampTz('happened_at');
            $t->string('resolution', 20)->nullable();
            $t->foreignId('resolved_by')->nullable()->constrained('users');
            $t->timestampTz('resolved_at')->nullable();
            $t->timestamps();
        });

        Schema::create('incident_parts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('incident_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained();
            $t->string('name', 120);
            $t->unsignedSmallInteger('quantity')->default(1);
            $t->timestampTz('created_at');
        });

        Schema::create('alerts', function (Blueprint $t) {
            $t->id();
            $t->string('type', 30)->index();
            $t->string('level', 10);
            $t->foreignId('hospital_id')->constrained();
            $t->foreignId('machine_id')->nullable()->constrained();
            $t->foreignId('incident_id')->nullable()->constrained();
            $t->string('message', 400);
            // Chiffres exacts utilisés par la règle, montrés dans « Pourquoi cette alerte ? ».
            $t->jsonb('facts');
            // Empêche une même règle de se déclencher deux fois pour la même cause.
            $t->string('dedupe_key', 120)->unique();
            $t->timestampTz('created_at');
            $t->timestampTz('resolved_at')->nullable();
            $t->index(['hospital_id', 'resolved_at']);
        });

        Schema::create('maintenances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('machine_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->date('done_on');
            $t->string('note', 500)->nullable();
            $t->timestampTz('created_at');
        });

        Schema::create('imports', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignId('hospital_id')->constrained();
            $t->foreignId('user_id')->constrained();
            $t->string('filename');
            $t->jsonb('rows');
            $t->jsonb('errors');
            $t->timestampTz('confirmed_at')->nullable();
            $t->timestampTz('created_at');
        });

        Schema::create('settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->jsonb('value');
        });

        Schema::create('notifications', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->string('type');
            $t->morphs('notifiable');
            $t->jsonb('data');
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
        });

        Schema::create('personal_access_tokens', function (Blueprint $t) {
            $t->id();
            $t->morphs('tokenable');
            $t->text('name');
            $t->string('token', 64)->unique();
            $t->text('abilities')->nullable();
            $t->timestamp('last_used_at')->nullable();
            $t->timestamp('expires_at')->nullable()->index();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['personal_access_tokens', 'notifications', 'settings', 'imports', 'maintenances', 'alerts', 'incident_parts', 'conflicts', 'journal', 'reports', 'photos', 'incidents', 'machine_states', 'machines'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropForeign(['hospital_id']));
        Schema::dropIfExists('hospitals');
        DB::statement('drop function if exists telema_journal_locked()');
    }
};
