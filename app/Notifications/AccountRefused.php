<?php

namespace App\Notifications;

use App\Models\AccountRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** La personne refusée le sait, avec la raison si l'agence en a donné une. */
class AccountRefused extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [10, 60, 300, 900];

    public function __construct(public readonly ?string $reason) {}

    /** @return list<string> */
    public function via(): array
    {
        return ['mail'];
    }

    public function toMail(AccountRequest $request): MailMessage
    {
        $mail = (new MailMessage)->subject('Votre demande de compte')->greeting("Bonjour {$request->name},")
            ->line('L\'agence n\'a pas accepté votre demande de compte.');
        if ($this->reason) {
            $mail->line('Raison donnée : '.$this->reason);
        }

        return $mail->line('Vous pouvez corriger votre demande et la refaire. Pour signaler une panne, aucun compte n\'est nécessaire.')
            ->action('Refaire une demande', url('/demander-un-compte'))
            ->line('Démonstration non officielle, données fictives.')->salutation('Telema');
    }
}
