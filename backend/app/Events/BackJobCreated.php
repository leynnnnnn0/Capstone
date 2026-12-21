<?php

namespace App\Events;

use App\Models\User;
use App\Models\WorkJob;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class BackJobCreated
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(
        public readonly WorkJob $backJob,
        public readonly ?User $actor = null,
    ) {}
}
