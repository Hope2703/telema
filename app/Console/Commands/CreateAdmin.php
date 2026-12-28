<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

/** Premier administrateur : aucun mot de passe par défaut, il est demandé et jamais affiché. */
class CreateAdmin extends Command
{
    protected $signature = 'telema:admin';

    protected $description = 'Crée un compte « Agence nationale »';

    public function handle(): int
    {
        $data = [
            'name' => $this->ask('Nom'),
            'email' => $this->ask('E-mail'),
            'password' => $this->secret('Mot de passe (12 caractères au moins)'),
        ];
        $check = Validator::make($data, ['name' => ['required', 'max:120'], 'email' => ['required', 'email', 'unique:users'], 'password' => ['required', Password::defaults()]]);
        if ($check->fails()) {
            foreach ($check->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }
        User::query()->create([...$data, 'role' => Role::Agency]);
        $this->info('Compte créé.');

        return self::SUCCESS;
    }
}
