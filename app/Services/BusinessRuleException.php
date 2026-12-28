<?php

namespace App\Services;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use RuntimeException;

/** Une règle métier refuse l'action. Le message est écrit pour l'utilisateur. */
class BusinessRuleException extends RuntimeException
{
    public function __construct(string $message, public readonly string $reason = 'refused')
    {
        parent::__construct($message);
    }

    public function report(): bool
    {
        return false;
    }

    public function render(Request $request): JsonResponse|RedirectResponse
    {
        if ($request->expectsJson() && ! $request->hasHeader('X-Inertia')) {
            return response()->json(['message' => $this->getMessage(), 'reason' => $this->reason], 422);
        }

        return back()->withErrors(['rule' => $this->getMessage()]);
    }
}
