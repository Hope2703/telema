<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Signal « quelque chose a changé ». Aucune donnée : l'écran relit ce qu'il a le droit de voir. */
class Live implements ShouldBroadcastNow
{
    public function __construct(public int $hospitalId, public string $kind, public ?string $ref = null) {}

    public static function changed(int $hospitalId, string $kind, ?string $ref = null): void
    {
        DB::afterCommit(function () use ($hospitalId, $kind, $ref) {
            try {
                broadcast(new self($hospitalId, $kind, $ref));
            } catch (Throwable $e) {
                // Le temps réel est un confort : son arrêt ne doit jamais faire échouer un signalement.
                Log::warning('Temps réel indisponible', ['error' => $e->getMessage()]);
            }
        });
    }

    /** @return list<Channel> */
    public function broadcastOn(): array
    {
        return array_values(array_filter([
            new PrivateChannel('national'),
            new PrivateChannel("hospital.{$this->hospitalId}"),
            $this->ref ? new Channel("tracking.{$this->ref}") : null,
            config('telema.demo_mode') ? new Channel('demo') : null,
        ]));
    }

    public function broadcastAs(): string
    {
        return 'changed';
    }

    /** @return array<string, string> */
    public function broadcastWith(): array
    {
        return ['kind' => $this->kind];
    }
}
