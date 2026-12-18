'use client';

import { ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppSelector } from '@/store/hooks';
import { toast } from 'sonner';

interface FloatingLPBarProps {
  whatsappNumber?: string;
  productShowcaseCount?: number;
}

export default function FloatingLPBar({ whatsappNumber, productShowcaseCount = 1 }: FloatingLPBarProps) {
  const cartItems = useAppSelector((state) => state.cart.items);

  const handleScrollToOrder = () => {
    // If there are multiple products and nothing has been added to the cart
    if (productShowcaseCount > 1 && cartItems.length === 0) {
      toast.error('অনুগ্রহ করে প্রথমে যেকোনো একটি পণ্য কার্টে (Add to Cart) যোগ করুন।');
      return;
    }

    const element = document.getElementById('order');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Extract digits for WhatsApp link
  const cleanWhatsappNumber = whatsappNumber ? whatsappNumber.replace(/[^0-9]/g, '') : '';
  const waHref = whatsappNumber?.startsWith('http')
    ? whatsappNumber
    : cleanWhatsappNumber
    ? `https://wa.me/${cleanWhatsappNumber}`
    : '';

  return (
    <div className="fixed bottom-[70px] md:bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[96vw] animate-in slide-in-from-bottom duration-300">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={handleScrollToOrder}
          className="rounded-full px-3.5 sm:px-5 h-8 sm:h-9 text-[11px] sm:text-xs font-bold gap-1.5 bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 hover:scale-[1.03] active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <ShoppingBag className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          Order Now
        </Button>

        {waHref && (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-full px-3 sm:px-4 h-8 sm:h-9 text-[11px] sm:text-xs font-bold gap-1.5 shadow-lg bg-background border-2 border-[#075E54] text-[#075E54] hover:bg-[#075E54] hover:text-white hover:scale-[1.03] active:scale-95 transition-all shrink-0"
          >
            <a href={waHref} target="_blank" rel="noopener noreferrer" aria-label="Order via WhatsApp">
              <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.067 2.877 1.215 3.076.149.198 2.095 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              WhatsApp Us
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
