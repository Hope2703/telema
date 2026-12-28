<?php

namespace App\Sms;

use Illuminate\Support\Facades\Log;

/** Pilote par défaut : n'envoie rien, écrit dans le journal avec un numéro masqué. */
class LogSmsGateway implements SmsGateway
{
    public function send(string $to, string $text): void
    {
        Log::info('SMS (non envoyé)', ['to' => str_repeat('•', max(0, strlen($to) - 3)).substr($to, -3), 'text' => $text]);
    }
}
