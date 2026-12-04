<?php

// app/Http/Controllers/Products/ProductController.php

namespace App\Http\Controllers\Products;

use App\Http\Controllers\Controller;
use App\Http\Requests\Products\StoreProductRequest;
use App\Http\Requests\Products\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\ProductService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class ProductController extends Controller
{
    public function __construct(
        private readonly ProductService $productService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $products = Product::query()
            ->with([
                'categories',
                'product_images',
                'product_3d_model',
                'product_warranty',
                'product_variants.product_variant_images',
                'product_option_groups.product_options',
            ])
            ->when(
                $request->search,
                fn ($q) => $q->where('name', 'like', "%{$request->search}%")
            )
            ->when(
                $request->has('is_active'),
                fn ($q) => $q->where('is_active', $request->boolean('is_active'))
            )
            ->when(
                $request->category_id,
                fn ($q) => $q->whereHas(
                    'categories',
                    fn ($q) => $q->where('categories.id', $request->category_id)
                )
            )
            ->when($request->string('unit')->toString(), fn ($q, string $unit) => $q->where('unit', $unit))
            ->when($request->has('has_3d_model'), fn ($q) => $request->boolean('has_3d_model')
                ? $q->whereHas('product_3d_model')
                : $q->whereDoesntHave('product_3d_model'))
            ->when($request->has('has_warranty'), fn ($q) => $request->boolean('has_warranty')
                ? $q->whereHas('product_warranty')
                : $q->whereDoesntHave('product_warranty'))
            ->when($request->has('has_variants'), fn ($q) => $request->boolean('has_variants')
                ? $q->whereHas('product_variants')
                : $q->whereDoesntHave('product_variants'))
            ->when(
                $request->string('sort')->toString(),
                function ($q, string $sort) {
                    match ($sort) {
                        'oldest' => $q->oldest(),
                        'name_asc' => $q->orderBy('name'),
                        'price_asc' => $q->orderBy('price_per_unit'),
                        'price_desc' => $q->orderByDesc('price_per_unit'),
                        default => $q->latest(),
                    };
                },
                fn ($q) => $q->latest()
            )
            ->paginate($request->per_page ?? 15);

        $collection = ProductResource::collection($products);

        if ($request->boolean('include_active_count')) {
            $collection->additional([
                'meta' => ['active_count' => Product::query()->where('is_active', true)->count()],
            ]);
        }

        return $collection->response();
    }


    public function store(StoreProductRequest $request): JsonResponse
    {
        try {
            $product = $this->productService->create(
                $request->validated(),
                $request->allFiles()
            );

            return response()->json([
                'message' => 'Product created successfully.',
                'data' => new ProductResource($product),
            ], 201);
        } catch (Throwable $e) {
            Log::error('Failed to create product', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'message' => 'Something went wrong while creating the product.',
            ], 500);
        }
    }

    public function show(Product $product): JsonResponse
    {
        $product->load([
            'categories',
            'product_images',
            'product_3d_model',
            'product_warranty',
            'product_variants.product_variant_images',
            'product_option_groups.product_options',
        ]);

        return response()->json([
            'data' => new ProductResource($product),
        ]);
    }

    public function update(UpdateProductRequest $request, Product $product): JsonResponse
    {
        try {
            $data = $request->validated();
            $data['deleted_image_ids'] = $request->input('deleted_image_ids', []);

            foreach ($request->input('variants', []) as $index => $variant) {
                if (isset($variant['deleted_image_ids'])) {
                    $data['variants'][$index]['deleted_image_ids'] = $variant['deleted_image_ids'];
                }
            }

            $product = $this->productService->update(
                $product,
                $data,
                $request->allFiles()
            );

            return response()->json([
                'message' => 'Product updated successfully.',
                'data' => new ProductResource($product),
            ]);
        } catch (Throwable $e) {
            Log::error('Failed to update product', [
                'product_id' => $product->id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Something went wrong while updating the product.',
            ], 500);
        }
    }

    public function destroy(Product $product): JsonResponse
    {
        try {
            $this->productService->delete($product);

            return response()->json([
                'message' => 'Product removed successfully.',
            ]);
        } catch (Throwable $e) {
            Log::error('Failed to delete product', [
                'product_id' => $product->id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Something went wrong while removing the product.',
            ], 500);
        }
    }
}
