<?php

namespace App\Events;

use App\Models\User;
use App\Models\WorkJob;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class WorkJobCreated
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(
        public readonly WorkJob $workJob,
        public readonly ?User $actor = null,
    ) {}
}
