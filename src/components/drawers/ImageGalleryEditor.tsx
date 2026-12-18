import { useState, type ChangeEvent } from 'react';
import { ArrowLeft, ArrowRight, GripVertical, Upload, X } from 'lucide-react';
import { compressImageFile } from '../../lib/imageUpload';
import { ProductImage } from '../ProductImage';

export const MAX_PRODUCT_IMAGES = 8;

interface ImageGalleryEditorProps {
  images: string[];
  onChange: (next: string[]) => void;
  processing: boolean;
  onProcessingChange: (busy: boolean) => void;
  onNotify: (msg: string) => void;
  compact?: boolean;
}

function reorderItems(list: string[], fromIdx: number, toIdx: number): string[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

export function ImageGalleryEditor({
  images,
  onChange,
  processing,
  onProcessingChange,
  onNotify,
  compact = false,
}: ImageGalleryEditorProps) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  async function handleFilesPicked(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length === 0) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - images.length;
    if (remainingSlots <= 0) {
      onNotify(`Maximum ${MAX_PRODUCT_IMAGES} images per product.`);
      return;
    }

    const toProcess = picked.slice(0, remainingSlots);
    if (picked.length > remainingSlots) {
      onNotify(`Only ${remainingSlots} more photo(s) can be added (max ${MAX_PRODUCT_IMAGES}).`);
    }

    onProcessingChange(true);
    try {
      const nextAdded: string[] = [];
      for (const file of toProcess) {
        const compressed = await compressImageFile(file);
        nextAdded.push(compressed);
      }
      if (nextAdded.length > 0) {
        onChange([...images, ...nextAdded]);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load selected image(s).');
    } finally {
      onProcessingChange(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#0b0b0c]">
          Product Photos ({images.length}/{MAX_PRODUCT_IMAGES})
        </span>
        {images.length > 1 && (
          <span className="text-[11px] text-[#585855]">
            Drag or tap arrows to rearrange · #1 is cover
          </span>
        )}
      </div>

      {images.length > 0 && (
        <div
          className={`grid gap-2 ${
            compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {images.map((src, idx) => {
            const isDragging = dragIdx === idx;
            const isDropTarget = overIdx === idx && dragIdx !== null && dragIdx !== idx;
            return (
              <div
                key={`${idx}-${src.slice(0, 32)}`}
                draggable
                onDragStart={(e) => {
                  setDragIdx(idx);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (overIdx !== idx) setOverIdx(idx);
                }}
                onDragLeave={() => {
                  if (overIdx === idx) setOverIdx(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = dragIdx ?? Number(e.dataTransfer.getData('text/plain'));
                  if (Number.isInteger(from)) {
                    onChange(reorderItems(images, from, idx));
                  }
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                className={`group relative bg-[#dfddd6] border transition-all select-none ${
                  isDropTarget
                    ? 'border-[#fa291b] ring-2 ring-[#fa291b]/30'
                    : 'border-[#bdbab0]'
                } ${isDragging ? 'opacity-50' : ''}`}
              >
                <div className="aspect-square w-full overflow-hidden bg-[#cfcdc7] cursor-grab active:cursor-grabbing">
                  <ProductImage
                    src={src}
                    alt={`Product photo ${idx + 1}`}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </div>

                <div className="absolute top-1 left-1 flex items-center gap-0.5 bg-[#0b0b0c]/85 text-white text-[10px] font-ui uppercase px-1.5 py-0.5">
                  <GripVertical className="w-2.5 h-2.5 opacity-80 hidden sm:inline" />
                  <span>{idx === 0 ? 'Cover' : `#${idx + 1}`}</span>
                </div>

                <button
                  type="button"
                  aria-label={`Remove photo ${idx + 1}`}
                  onClick={() => onChange(images.filter((_, i) => i !== idx))}
                  className="absolute top-1 right-1 w-6 h-6 bg-[#0b0b0c]/85 hover:bg-[#fa291b] text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                {images.length > 1 && (
                  <div className="grid grid-cols-2 border-t border-[#bdbab0] bg-[#f7f6f2]">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move photo ${idx + 1} left`}
                      onClick={() => onChange(reorderItems(images, idx, idx - 1))}
                      className="flex items-center justify-center py-1 text-[#0b0b0c] hover:bg-[#eceae4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-r border-[#bdbab0]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      aria-label={`Move photo ${idx + 1} right`}
                      onClick={() => onChange(reorderItems(images, idx, idx + 1))}
                      className="flex items-center justify-center py-1 text-[#0b0b0c] hover:bg-[#eceae4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {images.length < MAX_PRODUCT_IMAGES && (
        <label className="inline-flex items-center gap-2 border border-[#0b0b0c] bg-white hover:bg-[#0b0b0c] hover:text-white px-3.5 py-2 text-xs font-ui uppercase tracking-wider transition-colors cursor-pointer">
          <Upload className="w-4 h-4 shrink-0" />
          <span>
            {processing
              ? 'Optimizing photos...'
              : images.length > 0
                ? 'Add more photos'
                : 'Upload photos from device'}
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={processing}
            onChange={(e) => void handleFilesPicked(e)}
            className="sr-only"
          />
        </label>
      )}
    </div>
  );
}
