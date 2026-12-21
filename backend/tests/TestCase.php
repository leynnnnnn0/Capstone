<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['services.unisms.secret_key' => 'test-only']);
        \Illuminate\Support\Facades\Http::fake([
            'unismsapi.com/*' => \Illuminate\Support\Facades\Http::response([], 200),
        ]);
    }
}
