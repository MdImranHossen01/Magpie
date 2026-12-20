export interface TopSellerItem {
  rank: number;
  _id: string;
  storeName: string;
  subdomain: string;
  ownerName?: string;
  ownerPhone?: string;
  logoUrl?: string;
  totalOrders: number;
  deliveredOrders: number;
  totalSales: number;
  totalCommission: number;
  isCurrent?: boolean;
}

export async function getTopSellers(
  _startDate?: Date,
  _endDate?: Date,
  _currentResellerId?: string
): Promise<TopSellerItem[]> {
  return [];
}
