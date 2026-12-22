'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  MoreVertical,
  Edit,
  Trash2,
  Settings,
  PlusCircle,
  Loader2,
  SlidersHorizontal,
  Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { cn } from '@/lib/utils';

export interface ProductActionMenuProps {
  product: {
    _id?: string;
    name: string;
    slug: string;
    price?: number;
    salePrice?: number;
    stock?: number;
    isPublished?: boolean;
    isFeatured?: boolean;
    images?: string[];
    [key: string]: any;
  };
  className?: string;
}

export function ProductActionMenu({ product, className }: ProductActionMenuProps) {
  const router = useRouter();
  const { data: session } = useSession();

  const role = (session?.user as any)?.role;
  const isAdmin = Boolean(
    role && ['admin', 'super_admin', 'manager', 'moderator'].includes(role)
  );

  const [deleting, setDeleting] = useState(false);
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: product.name || '',
    price: String(product.price ?? 0),
    salePrice: product.salePrice ? String(product.salePrice) : '',
    stock: String(product.stock ?? 0),
    isPublished: product.isPublished !== false,
    isFeatured: Boolean(product.isFeatured),
  });

  if (!isAdmin) {
    return null;
  }

  const openQuickEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setForm({
      name: product.name || '',
      price: String(product.price ?? 0),
      salePrice: product.salePrice ? String(product.salePrice) : '',
      stock: String(product.stock ?? 0),
      isPublished: product.isPublished !== false,
      isFeatured: Boolean(product.isFeatured),
    });
    setQuickEditOpen(true);
  };

  const handleQuickUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!form.name.trim()) {
      toast.error('Product name is required');
      return;
    }

    setSaving(true);
    try {
      const target = encodeURIComponent(product.slug || product._id || '');
      const payload: Record<string, any> = {
        name: form.name.trim(),
        price: Math.max(0, Number(form.price) || 0),
        salePrice: form.salePrice ? Math.max(0, Number(form.salePrice)) : null,
        stock: Math.max(0, Number(form.stock) || 0),
        isPublished: form.isPublished,
        isFeatured: form.isFeatured,
      };

      const res = await fetch(`/api/products/${target}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update product');
      }

      toast.success('Product updated directly from storefront!');
      setQuickEditOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error updating product');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const result = await Swal.fire({
      title: 'Delete Product?',
      text: `"${product.name}" will be permanently deleted.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'Cancel',
    });

    if (!result.isConfirmed) return;

    setDeleting(true);
    try {
      const target = encodeURIComponent(product.slug || product._id || '');
      const res = await fetch(`/api/products/${target}`, { method: 'DELETE' });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to delete product');
      }
      toast.success('Product deleted successfully');
      router.refresh();
    } catch (err: any) {
      toast.error(`Error: ${err.message || 'Failed to delete product'}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div
        className={cn('absolute bottom-2.5 right-2.5 z-30', className)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={deleting}
              aria-label="Product admin actions"
              title="Quick Edit / Update / Delete"
              className="flex items-center justify-center size-7 rounded-full bg-background/90 backdrop-blur-sm border border-border/70 text-foreground hover:bg-primary hover:text-primary-foreground shadow-sm transition-colors cursor-pointer"
            >
              {deleting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <MoreVertical className="size-4" />
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 z-[60]">
            <DropdownMenuItem onClick={openQuickEdit} className="cursor-pointer font-medium">
              <SlidersHorizontal className="mr-2 size-4 text-primary" />
              Quick Update
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/admin/products/${product.slug || product._id}/edit`);
              }}
              className="cursor-pointer"
            >
              <Edit className="mr-2 size-4 text-primary" />
              Full Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={handleDeleteProduct}
              className="cursor-pointer text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 size-4" />
              Delete Product
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                router.push('/admin/products/new');
              }}
              className="cursor-pointer"
            >
              <PlusCircle className="mr-2 size-4 text-muted-foreground" />
              Add New Product
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                router.push('/admin/products');
              }}
              className="cursor-pointer"
            >
              <Settings className="mr-2 size-4 text-muted-foreground" />
              Manage All Products
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Inline Storefront Quick Update Modal */}
      <Dialog open={quickEditOpen} onOpenChange={setQuickEditOpen}>
        <DialogContent
          className="sm:max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle>Quick Update Product</DialogTitle>
            <DialogDescription>
              Update product title, price, or stock directly from the storefront.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleQuickUpdate} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="quick-name">Product Name</Label>
              <Input
                id="quick-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="quick-price">Price (৳)</Label>
                <Input
                  id="quick-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quick-sale">Sale Price</Label>
                <Input
                  id="quick-sale"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Optional"
                  value={form.salePrice}
                  onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quick-stock">Stock</Label>
                <Input
                  id="quick-stock"
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2">
                <Switch
                  id="quick-published"
                  checked={form.isPublished}
                  onCheckedChange={(checked) => setForm({ ...form, isPublished: Boolean(checked) })}
                />
                <Label htmlFor="quick-published" className="text-xs cursor-pointer">
                  Published
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="quick-featured"
                  checked={form.isFeatured}
                  onCheckedChange={(checked) => setForm({ ...form, isFeatured: Boolean(checked) })}
                />
                <Label htmlFor="quick-featured" className="text-xs cursor-pointer">
                  Featured
                </Label>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuickEditOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Save className="mr-2 size-4" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
