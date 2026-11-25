<?php

namespace App\Exceptions;

use Exception;

class SlotFullException extends Exception
{
    public function render()
    {
        return response()->json(['message' => $this->getMessage(), 'errors' => ['preferred_time' => [$this->getMessage()]]], 422);
    }
}
