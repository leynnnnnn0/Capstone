"use client";

import { apiV1 } from "@/lib/api-test"
import { useEffect, useState } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Eye, Pencil, Trash } from "lucide-react";

export default function Test() {
    const [products, setProducts] = useState<any[]>([]);

    useEffect(() => {
          apiV1("/api/test/products").then((data) => {
              setProducts(data);
          });
    }, []);

    useEffect(() => {
        console.log("Products updated:", products);
    }, [products])


    return (
      <div className="min-h-screen flex items-center justify-center min-w-screen">
        <div>
          <Table className="w-[1200px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[100px]">Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Price Per Unit</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products && products.map((product) => {
                return (
                  <TableRow>
                    <TableCell className="font-medium w-[300px]">
                      {product.name}
                    </TableCell>
                    <TableCell>
                      {product.is_active ? "Active" : "Inactive"}
                    </TableCell>
                    <TableCell>{product.price_per_unit}</TableCell>
                    <TableCell className="text-left">
                      <div className="flex items-end justify-end gap-4">
                                <Eye className="h-4 w-4 cursor-pointer" />
                                
                        <Pencil className="h-4 w-4 cursor-pointer" />

                        <Trash className="h-4 w-4 cursor-pointer" />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    );
}