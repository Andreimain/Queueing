<?php

namespace App\Http\Controllers;

use App\Events\QueueUpdated;
use App\Models\Visitor;
use App\Models\Office;
use App\Models\Course;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class VisitorController extends Controller
{
    public function create()
    {
        $offices = Office::all();
        $courses = Course::orderBy('name')->get();

        return view('register', compact('offices', 'courses'));
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:100',
            'contact_number' => 'required|string|max:15',
            'id_number' => 'nullable|string|max:50',
            'type' => 'required|in:student,visitor',
            'office_id' => 'required',
            'course_id' => 'nullable|exists:courses,id',
            'priority' => 'nullable|boolean',
            'purpose' => [
                Rule::requiredIf(function () use ($request) {
                    return $request->office_id !== 'others'
                        && Office::whereKey($request->office_id)
                            ->where('abbreviation', 'RO')
                            ->exists();
                }),
                'nullable',
                Rule::in(['enrollment', 'document_request']),
            ],
            'photo' => [
                'required_if:type,visitor',
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
        ]);

        if (
            $request->type === 'visitor' &&
            $request->filled('id_number')
        ) {
            $searchId = ltrim(trim($request->id_number), '0');

            if ($searchId === '') {
                $searchId = '0';
            }

            $activeVisitorExists = Visitor::where('type', 'visitor')
                ->where('presence_status', 'in')
                ->where(function ($query) use ($searchId) {
                    $query->where('id_number', $searchId)
                        ->orWhereRaw("ltrim(id_number, '0') = ?", [$searchId]);
                })
                ->exists();

            if ($activeVisitorExists) {
                return back()
                    ->withErrors([
                        'id_number' => 'This Visitor ID is already registered and currently IN the campus.'
                    ])
                    ->withInput();
            }
        }

        $photoPath = null;

        if (
            $request->type === 'visitor' &&
            $request->hasFile('photo')
        ) {
            $date = now()->format('Y-m-d');

            $folder = "visitor-photos/{$date}";

            $visitorName = Str::slug($request->name, '_');

            $extension = strtolower(
                $request->file('photo')->extension()
            );

            $baseFilename = "{$date}_{$visitorName}";
            $filename = "{$baseFilename}.{$extension}";

            $counter = 2;

            while (Storage::exists("{$folder}/{$filename}")) {
                $filename = "{$baseFilename}_{$counter}.{$extension}";
                $counter++;
            }

            $photoPath = $request->file('photo')->storeAs(
                $folder,
                $filename
            );
        }

        if ($request->office_id === 'others') {
            $request->validate([
                'other_office' => 'required|string|max:255',
            ]);

            $visitor = Visitor::create([
                'name' => $request->name,
                'contact_number' => $request->contact_number,
                'id_number' => $request->id_number,
                'photo_path' => $photoPath,
                'type' => $request->type,
                'purpose' => 'Enrollment',
                'course_id' => $request->type === 'student'
                    ? $request->course_id
                    : null,
                'office_id' => null,
                'other_office' => trim($request->other_office),
                'previous_office_id' => null,
                'queue_number' => null,
                'ticket_number' => null,
                'status' => null,
                'presence_status' => $request->type === 'visitor' ? 'in' : null,
                'in_at' => $request->type === 'visitor' ? now() : null,
                'out_at' => null,
                'priority' => false,
                'cashier_id' => null,
            ]);

            return view('ticket-others', compact('visitor'));
        }

        $request->validate([
            'office_id' => 'required|exists:offices,id',
        ]);

        $office = Office::findOrFail($request->office_id);

        $isRegistrar = strtoupper($office->abbreviation) === 'RO';
        $purpose = $isRegistrar ? $request->purpose : 'Enrollment';

        if (
            $isRegistrar &&
            $purpose === 'enrollment' &&
            $request->type === 'student' &&
            !$request->filled('course_id')
        ) {
            return back()
                ->withErrors([
                    'course_id' => 'Please select your course.'
                ])
                ->withInput();
        }

        $visitor = DB::transaction(function () use (
            $request,
            $office,
            $purpose,
            $photoPath,
            $isRegistrar
        ) {
            $today = now()->toDateString();

            $lastQueue = Visitor::where('office_id', $office->id)
                ->whereDate('created_at', $today)
                ->max('queue_number');

            $queueNumber = ($lastQueue ?? 0) + 1;

            $officePrefix = strtoupper(
                preg_replace(
                    '/[^A-Z0-9]/',
                    '',
                    strtoupper($office->abbreviation)
                )
            );

            if ($isRegistrar) {
                $ticketPrefix = match ($purpose) {
                    'enrollment' => 'RO-E',
                    'document_request' => 'RO-D',
                    default => throw new \InvalidArgumentException(
                        'Invalid Registrar purpose.'
                    ),
                };
            } else {
                $ticketPrefix = $officePrefix;
            }

            DB::table('daily_ticket_sequences')->insertOrIgnore([
                'office_id' => $office->id,
                'ticket_prefix' => $ticketPrefix,
                'ticket_date' => $today,
                'last_number' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $sequence = DB::table('daily_ticket_sequences')
                ->where('office_id', $office->id)
                ->where('ticket_prefix', $ticketPrefix)
                ->where('ticket_date', $today)
                ->lockForUpdate()
                ->first();

            $nextNumber = ((int) $sequence->last_number) + 1;

            DB::table('daily_ticket_sequences')
                ->where('id', $sequence->id)
                ->update([
                    'last_number' => $nextNumber,
                    'updated_at' => now(),
                ]);

            $formattedNumber = sprintf('%03d', $nextNumber);

            $ticketNumber = $isRegistrar
                ? $ticketPrefix . $formattedNumber
                : $ticketPrefix . '-' . $formattedNumber;

            return Visitor::create([
                'name' => $request->name,
                'contact_number' => $request->contact_number,
                'id_number' => $request->id_number,
                'photo_path' => $photoPath,
                'type' => $request->type,
                'purpose' => $purpose,
                'course_id' => $request->type === 'student'
                    ? $request->course_id
                    : null,
                'office_id' => $office->id,
                'other_office' => null,
                'previous_office_id' => null,
                'queue_number' => $queueNumber,
                'ticket_number' => $ticketNumber,
                'status' => 'waiting',
                'presence_status' => $request->type === 'visitor' ? 'in' : null,
                'in_at' => $request->type === 'visitor' ? now() : null,
                'out_at' => null,
                'priority' => (bool) $request->priority,
                'cashier_id' => null,
            ]);
        });

        event(new QueueUpdated(
            $office->id,
            $this->buildMonitorPayload($office)
        ));

        return view('ticket', compact('visitor'));
    }

    protected function buildMonitorPayload(Office $office): array
    {
        $today = now()->toDateString();

        $cashiers = $office->staff()->get();

        $servingVisitors = Visitor::where('office_id', $office->id)
            ->whereDate('created_at', $today)
            ->where('status', 'serving')
            ->get()
            ->keyBy('cashier_id');

        $upcomingQueues = Visitor::where('office_id', $office->id)
            ->whereDate('created_at', $today)
            ->where('status', 'waiting')
            ->orderBy('queue_number')
            ->take(15)
            ->get();

        return [
            'serving' => $cashiers->mapWithKeys(function ($cashier) use ($servingVisitors) {
                if (!$servingVisitors->has($cashier->id)) {
                    return [
                        $cashier->id => null
                    ];
                }

                $visitor = $servingVisitors[$cashier->id];

                return [
                    $cashier->id => [
                        'ticket' => $visitor->ticket_number,
                        'queue' => $visitor->queue_number,
                    ],
                ];
            })->toArray(),

            'upcoming' => $upcomingQueues
                ->pluck('ticket_number')
                ->toArray(),
        ];
    }
}
