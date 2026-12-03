<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Office;
use App\Models\User;
use App\Models\Visitor;
use Illuminate\Support\Facades\Auth;

class DashboardController extends Controller
{
    private function staffWaitingQuery(User $user, string $today)
    {
        $query = Visitor::where('office_id', $user->office_id)
            ->whereDate('created_at', $today)
            ->where('status', 'waiting');

        $office = $user->office;

        if (!$office || strtoupper($office->abbreviation) !== 'RO') {
            return $query;
        }

        $handle = $user->handle ?: 'Enrollment';

        $purposeValues = $handle === 'Document Request'
            ? ['Document Request', 'document_request']
            : ['Enrollment', 'enrollment'];

        $query->whereIn('purpose', $purposeValues);

        if ($handle === 'Enrollment') {
            $assignedCourseIds = $user->courses()
                ->pluck('courses.id');

            $query->where(function ($q) use ($assignedCourseIds) {
                $q->where('type', 'visitor')
                    ->orWhere(function ($studentQuery) use ($assignedCourseIds) {
                        $studentQuery
                            ->where('type', 'student')
                            ->whereIn('course_id', $assignedCourseIds);
                    });
            });
        }

        return $query;
    }

    public function index()
    {
        $today = now()->toDateString();
        $user = Auth::user();

        $totalOffices = Office::count();
        $totalStaff = User::where('role', 'staff')->count();
        $visitorsToday = Visitor::whereDate('created_at', $today)->count();

        $activeQueues = Office::whereHas('visitors', function ($q) use ($today) {
            $q->whereDate('created_at', $today)
                ->where('status', 'waiting');
        })->count();

        $offices = Office::withCount(['visitors as waiting_count' => function ($q) use ($today) {
            $q->whereDate('created_at', $today)
                ->where('status', 'waiting');
        }])->get();

        $currentServing = null;
        $waitingCount = 0;
        $skippedCount = 0;

        if (
            !$user->isAdmin() &&
            !$user->isSuperAdmin() &&
            !$user->isGuard() &&
            $user->office_id
        ) {
            $currentServing = Visitor::where('office_id', $user->office_id)
                ->whereDate('created_at', $today)
                ->where('status', 'serving')
                ->latest('updated_at')
                ->first();

            $waitingCount = $this->staffWaitingQuery($user, $today)
                ->count();

            $skippedCount = Visitor::where('office_id', $user->office_id)
                ->whereDate('created_at', $today)
                ->where('status', 'skipped')
                ->count();
        }

        return view('dashboard', compact(
            'totalOffices',
            'totalStaff',
            'visitorsToday',
            'activeQueues',
            'offices',
            'currentServing',
            'waitingCount',
            'skippedCount'
        ));
    }

    public function liveData()
    {
        $today = now()->toDateString();

        $offices = Office::withCount(['visitors as waiting_count' => function ($q) use ($today) {
            $q->whereDate('created_at', $today)
                ->where('status', 'waiting');
        }])->get();

        return response()->json([
            'totalOffices' => Office::count(),
            'totalStaff' => User::where('role', 'staff')->count(),
            'visitorsToday' => Visitor::whereDate('created_at', $today)->count(),
            'activeQueues' => Office::whereHas('visitors', function ($q) use ($today) {
                $q->whereDate('created_at', $today)
                    ->where('status', 'waiting');
            })->count(),
            'offices' => $offices->map(function ($office) {
                return [
                    'name' => $office->name,
                    'waiting_count' => $office->waiting_count,
                ];
            }),
        ]);
    }

    public function staffData()
    {
        $user = Auth::user();
        $office = $user->office;

        if (!$office) {
            return response()->json(['error' => 'No office assigned'], 404);
        }

        $today = now()->toDateString();

        $currentServing = Visitor::where('office_id', $office->id)
            ->whereDate('created_at', $today)
            ->where('status', 'serving')
            ->latest('updated_at')
            ->first();

        $waitingCount = $this->staffWaitingQuery($user, $today)
            ->count();

        $skippedCount = Visitor::where('office_id', $office->id)
            ->whereDate('created_at', $today)
            ->where('status', 'skipped')
            ->count();

        return response()->json([
            'current_serving' => $currentServing ? $currentServing->ticket_number : '—',
            'waiting_count' => $waitingCount,
            'skipped_count' => $skippedCount,
        ]);
    }
}
