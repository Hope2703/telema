<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('account_requests', fn (Blueprint $t) => $t->string('reason', 250)->nullable());
    }

    public function down(): void
    {
        Schema::table('account_requests', fn (Blueprint $t) => $t->dropColumn('reason'));
    }
};
