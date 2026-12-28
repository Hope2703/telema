<?php

namespace App\Notifications;

use App\Models\User;
use App\Sms\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class TelemaNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [10, 60, 300, 900];

    public function __construct(
        public readonly string $title,
        public readonly string $body,
        public readonly string $path,
        public readonly bool $urgent = false,
    ) {
        $this->afterCommit();
    }

    /** @return list<string> */
    public function via(User $user): array
    {
        return array_values(array_filter([
            'database',
            $user->notify_email ? 'mail' : null,
            // Le SMS coûte de l'argent : réservé à l'urgent.
            $this->urgent && $user->notify_sms && $user->phone ? SmsChannel::class : null,
        ]));
    }

    /** @return array<string, mixed> */
    public function toArray(User $user): array
    {
        return ['title' => $this->title, 'body' => $this->body, 'path' => $this->path, 'urgent' => $this->urgent];
    }

    public function toMail(User $user): MailMessage
    {
        return (new MailMessage)
            ->subject(($this->urgent ? 'Urgent : ' : '').$this->title)
            ->greeting($this->title)
            ->line($this->body)
            ->action('Ouvrir dans Telema', url($this->path))
            ->line('Démonstration non officielle, données fictives.')
            ->salutation('Telema');
    }

    public function toSms(User $user): string
    {
        return mb_strimwidth("Telema : {$this->title}. {$this->body}", 0, 155, '…');
    }
}
