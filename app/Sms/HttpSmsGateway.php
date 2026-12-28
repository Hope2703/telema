<?php

namespace App\Sms;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Pilote générique : POST JSON avec jeton. Les noms de champs se règlent selon le fournisseur. */
class HttpSmsGateway implements SmsGateway
{
    /** @param array{url: ?string, token: ?string, to_field: string, text_field: string, from: ?string} $config */
    public function __construct(private readonly array $config) {}

    public function send(string $to, string $text): void
    {
        if (blank($this->config['url'])) {
            throw new RuntimeException('SMS_HTTP_URL est vide.');
        }
        Http::timeout(10)->acceptJson()
            ->when($this->config['token'], fn ($http) => $http->withToken($this->config['token']))
            ->post($this->config['url'], array_filter([
                $this->config['to_field'] => $to,
                $this->config['text_field'] => $text,
                'from' => $this->config['from'],
            ]))->throw();
    }
}
