<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Kinshasa se lit par commune ; ailleurs, la ville suffit.
        Schema::table('hospitals', fn (Blueprint $t) => $t->string('commune', 40)->nullable()->index());
        // Vide : le guide s'ouvre à la prochaine connexion.
        Schema::table('users', fn (Blueprint $t) => $t->timestampTz('guide_seen_at')->nullable());

        // Un compte n'est jamais créé tout seul : une personne le demande, l'agence ou l'administrateur décide.
        Schema::create('account_requests', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('email', 190)->index();
            $t->string('phone', 30)->nullable();
            $t->string('role', 20);
            $t->foreignId('hospital_id')->nullable()->constrained()->nullOnDelete();
            $t->string('hospital_name', 120)->nullable();
            $t->string('message', 500)->nullable();
            $t->string('status', 20)->default('pending')->index();
            $t->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestampTz('decided_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('account_requests');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('guide_seen_at'));
        Schema::table('hospitals', fn (Blueprint $t) => $t->dropColumn('commune'));
    }
};
