<?php

namespace App\Sms;

interface SmsGateway
{
    /** Lève une exception si l'envoi échoue : la file d'attente réessaiera. */
    public function send(string $to, string $text): void;
}
