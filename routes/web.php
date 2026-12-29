<?php

use App\Http\Controllers\AccountRequestController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DemoController;
use App\Http\Controllers\Field\PublicController;
use App\Http\Controllers\Field\ServiceWorkerController;
use App\Http\Controllers\Field\TechnicianController;
use App\Http\Controllers\PhotoController;
use App\Http\Controllers\Staff\AccountController;
use App\Http\Controllers\Staff\AdminController;
use App\Http\Controllers\Staff\AlertController;
use App\Http\Controllers\Staff\HospitalController;
use App\Http\Controllers\Staff\ImportController;
use App\Http\Controllers\Staff\IncidentController;
use App\Http\Controllers\Staff\LabelController;
use App\Http\Controllers\Staff\MachineController;
use App\Http\Controllers\Staff\MaintenanceController;
use App\Http\Controllers\Staff\NationalController;
use App\Http\Controllers\Staff\ProfileController;
use App\Http\Controllers\Staff\ReportController;
use App\Services\FhirDevice;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', [AuthController::class, 'home']);

// --- Terrain, sans compte. Aucune session : un envoi préparé hors ligne reste valable des jours plus tard. ---
Route::withoutMiddleware('web')->group(function () {
    Route::get('/sw.js', ServiceWorkerController::class);
    Route::get('/coquille', [PublicController::class, 'shell']);
    Route::get('/signaler', [PublicController::class, 'shell']);
    Route::get('/m/{token}', [PublicController::class, 'machine'])->middleware('throttle:lookup');
    Route::get('/c/{code}', [PublicController::class, 'code'])->middleware('throttle:code');
    Route::get('/suivi/{ref}', [PublicController::class, 'tracking'])->middleware('throttle:lookup');
    Route::get('/provinces.geojson', [NationalController::class, 'provinces']);
    Route::get('/communes.geojson', [NationalController::class, 'communes']);
    // Une machine fictive à essayer, pour qui n'a pas d'étiquette sous la main.
    Route::get('/public/exemple', [PublicController::class, 'sample'])->middleware(['demo', 'throttle:lookup']);

    Route::prefix('public')->group(function () {
        Route::get('/machines/{token}', [PublicController::class, 'machineJson'])->middleware('throttle:lookup');
        Route::get('/codes/{code}', [PublicController::class, 'codeJson'])->middleware('throttle:code');
        Route::get('/suivi/{ref}', [PublicController::class, 'trackingJson'])->middleware('throttle:lookup');
        Route::post('/reports', [PublicController::class, 'store'])->middleware('throttle:report');
    });

    // Définitions FHIR publiques, citées par les exports.
    Route::get('/fhir/StructureDefinition/operational-state', fn () => response()->json(FhirDevice::stateDefinition(), 200, ['Content-Type' => 'application/fhir+json']));
    Route::get('/fhir/ValueSet/operational-state', fn () => response()->json(FhirDevice::valueSet(), 200, ['Content-Type' => 'application/fhir+json']));
    Route::get('/fhir/CodeSystem/{id}', fn (string $id) => response()->json(FhirDevice::codeSystem($id) ?? abort(404), 200, ['Content-Type' => 'application/fhir+json']));
});

// --- Connexion ---
Route::middleware('guest')->group(function () {
    Route::get('/connexion', [AuthController::class, 'show'])->name('login');
    Route::post('/connexion', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/connexion/demo', [AuthController::class, 'demoLogin'])->middleware(['demo', 'throttle:demo']);
    Route::get('/demander-un-compte', [AccountRequestController::class, 'create']);
    Route::post('/demander-un-compte', [AccountRequestController::class, 'store'])->middleware('throttle:login');
    Route::get('/mot-de-passe-oublie', [AuthController::class, 'forgot']);
    Route::post('/mot-de-passe-oublie', [AuthController::class, 'sendLink'])->middleware('throttle:login');
    Route::get('/mot-de-passe/{token}', [AuthController::class, 'reset'])->name('password.reset');
    Route::post('/mot-de-passe', [AuthController::class, 'storeReset'])->middleware('throttle:login');
});
Route::post('/deconnexion', [AuthController::class, 'logout'])->middleware('auth');

// --- Mode présentation ---
Route::middleware('demo')->prefix('demo')->group(function () {
    Route::get('/', [DemoController::class, 'index']);
    Route::get('/donnees', [DemoController::class, 'data'])->middleware('throttle:demo');
    Route::post('/etape', [DemoController::class, 'step'])->middleware('throttle:demo');
    Route::post('/reinitialiser', [DemoController::class, 'reset'])->middleware(['auth', 'role:admin', 'throttle:demo-reset']);
});

Route::middleware('auth')->group(function () {
    Route::get('/photos/{photo}', PhotoController::class)->whereUuid('photo');
    Route::get('/notifications', [AccountController::class, 'notifications']);
    Route::post('/notifications/lues', [AccountController::class, 'readAll']);
    Route::post('/notifications/preferences', [AccountController::class, 'preferences']);
    Route::get('/notifications/{id}', [AccountController::class, 'open'])->whereUuid('id');

    Route::get('/profil', [ProfileController::class, 'show']);
    Route::put('/profil', [ProfileController::class, 'update']);
    Route::put('/profil/mot-de-passe', [ProfileController::class, 'password'])->middleware('throttle:login');
    Route::get('/guide', [ProfileController::class, 'guide']);
    Route::post('/guide/vu', [ProfileController::class, 'guideSeen']);

    // --- Technicien ---
    Route::middleware('role:technician')->prefix('terrain')->group(function () {
        Route::get('/donnees', [TechnicianController::class, 'data']);
        Route::post('/actions', [TechnicianController::class, 'action'])->middleware('throttle:120,1');
        Route::get('/{any?}', [TechnicianController::class, 'shell'])->where('any', '.*');
    });

    // --- Hôpital et agence ---
    Route::middleware('role:manager,agency,admin')->group(function () {
        Route::get('/pannes', [IncidentController::class, 'index']);
        Route::get('/pannes/{incident:ref}', [IncidentController::class, 'show']);
        Route::get('/machines', [MachineController::class, 'index']);
        Route::get('/machines/{machine}', [MachineController::class, 'show'])->whereNumber('machine');
        Route::get('/machines/{machine}/fhir', [MachineController::class, 'fhir'])->whereNumber('machine');
        Route::get('/maintenance', [MaintenanceController::class, 'index']);
        Route::get('/alertes', [AlertController::class, 'index']);
        Route::get('/rapports', [ReportController::class, 'index']);
        Route::get('/rapports/pdf', [ReportController::class, 'pdf'])->middleware('throttle:20,1');
        Route::get('/rapports/csv', [ReportController::class, 'csv'])->middleware('throttle:20,1');
    });

    Route::middleware('role:manager')->group(function () {
        Route::get('/hopital', [HospitalController::class, 'mine']);
        Route::post('/hopital/a-jour', [HospitalController::class, 'confirmInventory']);
        Route::post('/pannes/{incident:ref}/etat', [IncidentController::class, 'transition']);
        Route::post('/pannes/{incident:ref}/notes', [IncidentController::class, 'note']);
        Route::post('/conflits/{conflict}', [IncidentController::class, 'resolve']);
        Route::get('/machines/ajouter', [MachineController::class, 'create']);
        Route::post('/machines', [MachineController::class, 'store']);
        Route::get('/machines/{machine}/modifier', [MachineController::class, 'edit']);
        Route::put('/machines/{machine}', [MachineController::class, 'update']);
        Route::post('/machines/{machine}/reforme', [MachineController::class, 'retire']);
        Route::post('/machines/{machine}/maintenance', [MaintenanceController::class, 'done']);
        Route::get('/importer', [ImportController::class, 'create']);
        Route::get('/importer/modele', [ImportController::class, 'template']);
        Route::post('/importer', [ImportController::class, 'store']);
        Route::get('/importer/{id}', [ImportController::class, 'show'])->whereUuid('id');
        Route::post('/importer/{id}/valider', [ImportController::class, 'confirm'])->whereUuid('id');
        Route::get('/etiquettes', [LabelController::class, 'index']);
        Route::get('/etiquettes/pdf', [LabelController::class, 'pdf'])->middleware('throttle:20,1');
    });

    Route::middleware('role:agency,admin')->group(function () {
        Route::get('/national', [NationalController::class, 'index']);
        Route::get('/national/donnees', [NationalController::class, 'data']);
        Route::get('/hopitaux/{hospital}', [HospitalController::class, 'show']);
        Route::get('/comptes', [AdminController::class, 'users']);
        Route::post('/comptes', [AdminController::class, 'storeUser']);
        Route::put('/comptes/{user}', [AdminController::class, 'updateUser']);
        Route::post('/demandes/{accountRequest}/accepter', [AccountRequestController::class, 'accept']);
        Route::post('/demandes/{accountRequest}/refuser', [AccountRequestController::class, 'refuse']);
        Route::post('/comptes/{user}/lien', [AdminController::class, 'inviteUser']);
    });

    // --- Configuration : administrateur seulement ---
    Route::middleware('role:admin')->group(function () {
        Route::get('/hopitaux', [AdminController::class, 'hospitals']);
        Route::post('/hopitaux', [AdminController::class, 'saveHospital']);
        Route::put('/hopitaux/{hospital}', [AdminController::class, 'saveHospital']);
        Route::get('/reglages', [AdminController::class, 'settings']);
        Route::post('/reglages', [AdminController::class, 'saveSettings']);
        Route::get('/api-jetons', [AdminController::class, 'tokens']);
        Route::post('/api-jetons', [AdminController::class, 'createToken']);
        Route::delete('/api-jetons/{id}', [AdminController::class, 'revokeToken']);
        Route::get('/openapi.json', fn () => response()->file(resource_path('openapi.json'), ['Content-Type' => 'application/json']));
        Route::get('/api-documentation', fn () => Inertia::render('ApiDocs', ['spec' => json_decode((string) file_get_contents(resource_path('openapi.json')), true)]));
    });
});
