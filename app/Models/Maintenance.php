<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $done_on
 */
class Maintenance extends Model
{
    public $timestamps = false;

    protected $fillable = ['machine_id', 'user_id', 'done_on', 'note', 'created_at'];

    protected function casts(): array
    {
        return ['done_on' => 'date', 'created_at' => 'datetime'];
    }

    /** @return BelongsTo<Machine, $this> */
    public function machine(): BelongsTo
    {
        return $this->belongsTo(Machine::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
