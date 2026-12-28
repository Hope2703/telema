<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $started_at
 * @property ?Carbon $ended_at
 */
class MachineState extends Model
{
    public $timestamps = false;

    protected $fillable = ['machine_id', 'status', 'started_at', 'ended_at'];

    protected function casts(): array
    {
        return ['started_at' => 'datetime', 'ended_at' => 'datetime'];
    }
}
