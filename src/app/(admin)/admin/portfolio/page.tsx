'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Briefcase, Plus, Trash2, Edit3, Loader2, RefreshCw } from 'lucide-react';
import { ImageUpload } from '@/components/ui/image-upload';
import { toast } from 'sonner';
import Swal from 'sweetalert2';

export default function AdminPortfolioPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    clientName: '',
    category: 'Corporate Gifts',
    description: '',
    imageUrl: '',
    quantityDelivered: '',
    completedDate: '',
    featured: false,
    isActive: true,
  });

  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/portfolio?all=true');
      const data = await res.json();
      if (res.ok && data.success) setItems(data.items || []);
    } catch {
      toast.error('Failed to load portfolio items');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({
      title: '',
      clientName: '',
      category: 'Corporate Gifts',
      description: '',
      imageUrl: '',
      quantityDelivered: '',
      completedDate: '',
      featured: false,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setForm({
      title: item.title || '',
      clientName: item.clientName || '',
      category: item.category || 'Corporate Gifts',
      description: item.description || '',
      imageUrl: item.images?.[0] || '',
      quantityDelivered: item.quantityDelivered || '',
      completedDate: item.completedDate ? new Date(item.completedDate).toISOString().slice(0, 10) : '',
      featured: Boolean(item.featured),
      isActive: item.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      toast.error('Title and description are required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(editing ? { itemId: editing._id } : {}),
        title: form.title,
        clientName: form.clientName,
        category: form.category,
        description: form.description,
        images: form.imageUrl.trim() ? [form.imageUrl.trim()] : [],
        quantityDelivered: form.quantityDelivered,
        completedDate: form.completedDate || null,
        featured: form.featured,
        isActive: form.isActive,
      };
      const res = await fetch('/api/portfolio', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(editing ? 'Portfolio item updated!' : 'Portfolio item added!');
        setModalOpen(false);
        fetchItems();
      } else {
        toast.error(data.error || 'Failed to save');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: any) => {
    const confirm = await Swal.fire({
      title: `Delete "${item.title}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;

    const res = await fetch(`/api/portfolio?id=${item._id}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Deleted');
      fetchItems();
    }
  };

  return (
    <div className="flex-1 space-y-5 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-primary" />
            Portfolio Management
          </h1>
          <p className="hidden md:block text-xs md:text-sm text-muted-foreground">
            Showcase completed corporate gift projects on the public /portfolio page
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={fetchItems}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="h-4 w-4 mr-1" />
            Add Portfolio Project
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No portfolio projects yet. Add your first corporate gift case study!
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <Card key={item._id} className="overflow-hidden flex flex-col">
              {item.images?.[0] && (
                <div className="aspect-video bg-muted overflow-hidden">
                  <img
                    src={item.images[0]}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="text-xs">
                    {item.category}
                  </Badge>
                  {item.featured && <Badge>Featured</Badge>}
                </div>
                <CardTitle className="text-base mt-1">{item.title}</CardTitle>
                {item.clientName && (
                  <CardDescription className="text-xs">Client: {item.clientName}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-3">
                <p className="text-xs text-muted-foreground line-clamp-3">{item.description}</p>
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    {item.quantityDelivered || 'Corporate Project'}
                  </span>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(item)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => handleDelete(item)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Portfolio Project' : 'Add Portfolio Project'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs font-medium">Project Title *</label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Executive Gift Box Set for ABC Bank"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium">Client Name</label>
                <Input
                  value={form.clientName}
                  onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                  placeholder="Company / Organization"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Category</label>
                <Input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Corporate Gifts / Diaries / Mugs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium">Project Image</label>
                <span className="text-[11px] text-muted-foreground">
                  Recommended: 16:9 (1200×675px)
                </span>
              </div>
              <ImageUpload
                value={form.imageUrl}
                onUpload={(url: string) => setForm({ ...form, imageUrl: url || '' })}
                folder="portfolio"
              />
              <Input
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="Or paste image URL (https://...)"
                className="mt-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium">Quantity Delivered</label>
                <Input
                  value={form.quantityDelivered}
                  onChange={(e) => setForm({ ...form, quantityDelivered: e.target.value })}
                  placeholder="e.g. 500 Sets"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Completed Date</label>
                <Input
                  type="date"
                  value={form.completedDate}
                  onChange={(e) => setForm({ ...form, completedDate: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium">Description *</label>
              <textarea
                className="w-full min-h-[90px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Brief details of customization, branding, and delivery..."
              />
            </div>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                Featured Project
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Visible on Public Portfolio
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
