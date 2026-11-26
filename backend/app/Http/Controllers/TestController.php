<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\Request;

class TestController extends Controller
{
    public function getProducts(){
        return Product::take(5)->get();
    }
}
