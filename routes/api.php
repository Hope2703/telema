<?php

use App\Http\Controllers\Api\V1Controller;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::middleware('abilities:machines:read')->group(function () {
        Route::get('/machines', [V1Controller::class, 'machines']);
        Route::get('/machines/{machine}', [V1Controller::class, 'machine'])->whereNumber('machine');
        Route::get('/machines/{machine}/fhir', [V1Controller::class, 'fhir'])->whereNumber('machine');
    });
    Route::get('/hospitals', [V1Controller::class, 'hospitals'])->middleware('abilities:hospitals:read');
    Route::get('/incidents', [V1Controller::class, 'incidents'])->middleware('abilities:incidents:read');
});
