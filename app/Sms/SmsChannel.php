<?php

namespace App\Sms;

use App\Models\User;
use App\Notifications\TelemaNotification;

class SmsChannel
{
    public function __construct(private readonly SmsGateway $gateway) {}

    public function send(User $user, TelemaNotification $notification): void
    {
        if ($user->phone) {
            $this->gateway->send($user->phone, $notification->toSms($user));
        }
    }
}
