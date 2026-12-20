export interface SyncResult {
  productId: string;
  resellersUpdated: number;
  errors: string[];
}

export async function syncProductToResellers(productId: string): Promise<SyncResult> {
  return { productId, resellersUpdated: 0, errors: [] };
}

export async function syncAllProducts(): Promise<{ total: number; updated: number; errors: string[] }> {
  return { total: 0, updated: 0, errors: [] };
}

export async function unpublishProductFromResellers(_productId: string): Promise<number> {
  return 0;
}

export async function addProductToReseller(
  _resellerId: string,
  _productId: string,
  _customPrice?: number
): Promise<null> {
  return null;
}
