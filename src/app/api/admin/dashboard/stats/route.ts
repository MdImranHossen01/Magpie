import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import Order from '@/models/Order';
import User from '@/models/User';
import Product from '@/models/Product';
import Expense from '@/models/Expense';
import LedgerAccount from '@/models/LedgerAccount';
import Bill from '@/models/Bill';
import SupplierBill from '@/models/SupplierBill';
import CorporateOrder from '@/models/CorporateOrder';
import Quotation from '@/models/Quotation';
import Partner from '@/models/Partner';
import PartnerTransaction from '@/models/PartnerTransaction';
import ProfitDistribution from '@/models/ProfitDistribution';
import PortfolioItem from '@/models/PortfolioItem';
import Subscriber from '@/models/Subscriber';
import BusinessLoan from '@/models/BusinessLoan';
import { syncPayablesToLedger } from '@/lib/ledgerHelper';
import { getTopSellers } from '@/lib/topSellersHelper';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session || !(['admin', 'super_admin'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    // Ensure payables and liabilities are synced to ledger before reading stats
    await syncPayablesToLedger().catch(() => {});

    const { searchParams } = new URL(req.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    // Default range: Last 30 days
    const defaultFrom = new Date();
    defaultFrom.setDate(defaultFrom.getDate() - 30);
    const defaultTo = new Date();

    let startDate = defaultFrom;
    if (from) {
      const parsedFrom = new Date(from);
      if (!isNaN(parsedFrom.getTime())) {
        startDate = new Date(Date.UTC(parsedFrom.getUTCFullYear(), parsedFrom.getUTCMonth(), parsedFrom.getUTCDate()));
      }
    } else {
      startDate = new Date(Date.UTC(defaultFrom.getUTCFullYear(), defaultFrom.getUTCMonth(), defaultFrom.getUTCDate()));
    }

    let endDate = defaultTo;
    if (to) {
      const parsedTo = new Date(to);
      if (!isNaN(parsedTo.getTime())) {
        endDate = new Date(Date.UTC(parsedTo.getUTCFullYear(), parsedTo.getUTCMonth(), parsedTo.getUTCDate(), 23, 59, 59, 999));
      }
    } else {
      endDate = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate(), 23, 59, 59, 999));
    }

    await connectToDatabase();

    // Previous Period Calculation for Dynamic Growth Comparison
    const periodDuration = endDate.getTime() - startDate.getTime();
    const prevStartDate = new Date(startDate.getTime() - periodDuration);
    const prevEndDate = new Date(startDate.getTime() - 1);

    // 7 Days Range Calculation for 7-day Matrix
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const motherOrderFilter = {
      $or: [
        { deletedAt: null },
        { paymentStatus: 'Paid' },
        { status: 'Delivered' }
      ],
      orderSource: { $ne: 'reseller_storefront' },
      systemNote: { $not: /^Reseller Order/ }
    };

    // Concurrently fetch all metrics using Promise.all
    const [
      revenueStats,
      prevRevenueStats,
      expenseStats,
      prevExpenseStats,
      orderStatusStats,
      totalUsersCount,
      activeResellersCount,
      pendingResellersCount,
      subscribersCount,
      stockValueStats,
      lowStockProducts,
      ledgerAccounts,
      resellerWallets,
      pendingPayoutsStats,
      dueBillsStats,
      chartData,
      sevenDaysOrders,
      sevenDaysExpenses,
      activeLoansStats,
      dueSupplierBillsStats,
      totalAllProductsCount,
      motherProductsCount,
      resellerProductsCount,
      pendingApprovalProductsCount,
      corporateRevenueStats,
      prevCorporateRevenueStats,
      allCorpOrdersSummary,
      corpOrdersByStatus,
      corpMonthlyTrendRaw,
      quotationStatusCounts,
      partnersList,
      pendingPartnerTxCount,
      profitDistStats,
      portfolioCount
    ] = await Promise.all([
      // 1. Revenue, COGS, Delivery charge stats (Current Period)
      Order.aggregate([
        { 
          $match: { 
            status: { $in: ['Paid', 'Confirmed', 'Ready for Delivery', 'Released for Delivery', 'Delivered'] },
            createdAt: { $gte: startDate, $lte: endDate },
            ...motherOrderFilter
          } 
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalAmount' },
            totalDeliveryCharge: { $sum: '$deliveryCharge' },
            salesCount: { $sum: 1 },
            paidRevenue: {
              $sum: {
                $cond: [{ $in: ['$status', ['Paid', 'Delivered']] }, '$totalAmount', 0]
              }
            },
            totalCOGS: { 
              $sum: { 
                $sum: {
                  $map: {
                    input: '$items',
                    as: 'item',
                    in: { $multiply: ['$$item.quantity', { $ifNull: ['$$item.purchasePrice', 0] }] }
                  }
                }
              }
            }
          }
        }
      ]),

      // 1b. Previous Period Revenue Stats for Dynamic %
      Order.aggregate([
        { 
          $match: { 
            status: { $in: ['Paid', 'Confirmed', 'Ready for Delivery', 'Released for Delivery', 'Delivered'] },
            createdAt: { $gte: prevStartDate, $lte: prevEndDate },
            ...motherOrderFilter
          } 
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalAmount' },
            totalDeliveryCharge: { $sum: '$deliveryCharge' },
            salesCount: { $sum: 1 },
            totalCOGS: { 
              $sum: { 
                $sum: {
                  $map: {
                    input: '$items',
                    as: 'item',
                    in: { $multiply: ['$$item.quantity', { $ifNull: ['$$item.purchasePrice', 0] }] }
                  }
                }
              }
            }
          }
        }
      ]),

      // 2. Expenses breakdown by category (Current Period)
      Expense.aggregate([
        { 
          $match: { 
            date: { $gte: startDate, $lte: endDate },
            type: { $ne: 'income' }
          } 
        },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' }
          }
        }
      ]),

      // 2b. Expenses for Previous Period
      Expense.aggregate([
        { 
          $match: { 
            date: { $gte: prevStartDate, $lte: prevEndDate },
            type: { $ne: 'income' }
          } 
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' }
          }
        }
      ]),

      // 3. Order counts grouped by workflow status (all orders fulfilled via mother courier logistics)
      Order.aggregate([
        {
          $match: {
            $or: [
              { deletedAt: null },
              { paymentStatus: 'Paid' },
              { status: 'Delivered' }
            ]
          }
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: '$totalAmount' }
          }
        }
      ]),

      // 4. Total registered customers
      User.countDocuments({ role: 'user' }),

      // 5. Active Resellers
      Promise.resolve(0),

      // 5b. Pending Resellers awaiting approval
      Promise.resolve(0),

      // 6. Subscribers
      Subscriber.countDocuments({ isActive: true }).catch(() => 0),

      // 7. Total Stock & Stock Purchase Value (accounting for variant stocks)
      Product.aggregate([
        { $match: { isPublished: true } },
        {
          $addFields: {
            effectiveStock: {
              $cond: {
                if: {
                  $and: [
                    { $isArray: '$variants' },
                    { $gt: [{ $size: '$variants' }, 0] }
                  ]
                },
                then: { $sum: '$variants.stock' },
                else: { $ifNull: ['$stock', 0] }
              }
            },
            effectivePurchasePrice: {
              $ifNull: [
                '$purchasePrice',
                {
                  $cond: {
                    if: {
                      $and: [
                        { $isArray: '$variants' },
                        { $gt: [{ $size: '$variants' }, 0] },
                        { $ne: [{ $arrayElemAt: ['$variants.purchasePrice', 0] }, null] }
                      ]
                    },
                    then: { $arrayElemAt: ['$variants.purchasePrice', 0] },
                    else: { $multiply: ['$price', 0.7] }
                  }
                }
              ]
            }
          }
        },
        {
          $group: {
            _id: null,
            totalStockQuantity: { $sum: '$effectiveStock' },
            totalStockValue: {
              $sum: { $multiply: ['$effectiveStock', '$effectivePurchasePrice'] }
            },
            totalProductsCount: { $sum: 1 }
          }
        }
      ]),

      // 8. Low Stock alerts (stock < 5)
      Product.find({ stock: { $lt: 5 }, isPublished: true })
        .select('name stock price images slug')
        .limit(6)
        .lean(),

      // 9. Ledger Accounts (CASH, BANK, AR, AP)
      LedgerAccount.find({
        $or: [{ resellerId: null }, { resellerId: { $exists: false } }]
      }).lean().catch(() => []),

      // 10. Reseller Wallets Total
      Promise.resolve([] as any[]),

      // 10b. Pending Payouts Requests
      Promise.resolve([] as any[]),

      // 11. Due Bills (Receivables from B2B / Wholesale bills)
      Bill.aggregate([
        { $match: { status: 'Due' } },
        {
          $group: {
            _id: null,
            totalDueBills: { $sum: '$currentBillDue' },
            count: { $sum: 1 }
          }
        }
      ]).catch(() => []),

      // 12. Chart Data (Daily aggregation for Range)
      Order.aggregate([
        {
          $match: {
            status: { $in: ['Paid', 'Confirmed', 'Ready for Delivery', 'Released for Delivery', 'Delivered'] },
            createdAt: { $gte: startDate, $lte: endDate },
            ...motherOrderFilter
          }
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
            },
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
            cogs: { 
              $sum: { 
                $sum: {
                  $map: {
                    input: '$items',
                    as: 'item',
                    in: { $multiply: ['$$item.quantity', { $ifNull: ['$$item.purchasePrice', 0] }] }
                  }
                }
              }
            },
            deliveryCharge: { $sum: '$deliveryCharge' }
          }
        },
        {
          $project: {
            _id: 0,
            date: '$_id',
            revenue: 1,
            orders: 1,
            cogs: 1,
            profit: { $subtract: [{ $subtract: ['$revenue', '$cogs'] }, '$deliveryCharge'] }
          }
        },
        { $sort: { date: 1 } }
      ]),

      // 13. Last 7 Days Orders for Performance Matrix
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: sevenDaysAgo },
            ...motherOrderFilter
          }
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
            },
            sales: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
            deliveredSales: {
              $sum: {
                $cond: [{ $in: ['$status', ['Paid', 'Delivered']] }, '$totalAmount', 0]
              }
            }
          }
        }
      ]),

      // 14. Last 7 Days Expenses for Performance Matrix
      Expense.aggregate([
        {
          $match: {
            date: { $gte: sevenDaysAgo },
            type: { $ne: 'income' }
          }
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$date' }
            },
            expense: { $sum: '$amount' }
          }
        }
      ]),

      // 15. Active Business Loans Liability
      BusinessLoan.aggregate([
        { $match: { status: 'Active' } },
        {
          $group: {
            _id: null,
            totalActiveLoansDue: { $sum: '$dueAmount' }
          }
        }
      ]).catch(() => []),

      // 15b. Due Supplier Bills (Payables for purchases from suppliers)
      SupplierBill.aggregate([
        { $match: { status: 'Due' } },
        {
          $group: {
            _id: null,
            totalDueSupplierBills: { $sum: '$dueAmount' },
            count: { $sum: 1 }
          }
        }
      ]).catch(() => []),

      // 16. Total Products Breakdown
      Product.countDocuments({}),
      Product.countDocuments({
        $or: [{ uploadedBy: null }, { uploadedBy: { $exists: false } }]
      }),
      Product.countDocuments({
        uploadedBy: { $ne: null, $exists: true }
      }),
      Product.countDocuments({
        uploadedBy: { $ne: null, $exists: true },
        isPublished: true,
        $or: [{ isApprovedByAdmin: false }, { isApprovedByAdmin: { $exists: false } }]
      }),

      // 17. Corporate Orders Revenue & COGS (Current Period)
      CorporateOrder.aggregate([
        {
          $match: {
            status: { $ne: 'Cancelled' },
            orderDate: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalSales' },
            paidRevenue: { $sum: '$customerPaid' },
            totalCOGS: { $sum: '$totalPurchaseCost' },
            salesCount: { $sum: 1 },
          },
        },
      ]).catch(() => []),

      // 18. Corporate Orders Revenue & COGS (Previous Period)
      CorporateOrder.aggregate([
        {
          $match: {
            status: { $ne: 'Cancelled' },
            orderDate: { $gte: prevStartDate, $lte: prevEndDate },
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalSales' },
            totalCOGS: { $sum: '$totalPurchaseCost' },
            salesCount: { $sum: 1 },
          },
        },
      ]).catch(() => []),

      // 19. MAGPIE Business Overview — All-time Corporate Orders Summary
      CorporateOrder.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalSales: { $sum: '$totalSales' },
            totalCost: { $sum: '$totalCost' },
            netProfit: { $sum: '$netProfit' },
            customerDue: { $sum: '$customerDue' },
            supplierPayable: { $sum: '$supplierPayable' },
          },
        },
      ]).catch(() => []),

      // 20. Corporate Orders by Status (for Pipeline Bar Chart)
      CorporateOrder.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            sales: { $sum: '$totalSales' },
          },
        },
      ]).catch(() => []),

      // 21. Corporate Orders 6-Month Trend (for Composed Bar + Spike Area Chart)
      CorporateOrder.aggregate([
        {
          $match: {
            status: { $ne: 'Cancelled' },
            orderDate: {
              $gte: new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1),
            },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$orderDate' } },
            sales: { $sum: '$totalSales' },
            cost: { $sum: '$totalCost' },
            profit: { $sum: '$netProfit' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]).catch(() => []),

      // 22. Customer Quotations (RFQ) breakdown
      Quotation.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]).catch(() => []),

      // 23. Dynamic Partners summary & equity shares
      Partner.find({})
        .select('name partnerCode status profitSharePercent capitalBalance totalProfitEarned totalProfitPaid loanBalance')
        .lean()
        .catch(() => []),

      // 24. Pending Partner Ledger Approvals
      PartnerTransaction.countDocuments({ approvalStatus: 'pending' }).catch(() => 0),

      // 25. Profit Distribution summary
      ProfitDistribution.aggregate([
        {
          $group: {
            _id: '$approvalStatus',
            count: { $sum: 1 },
            totalNet: { $sum: '$netProfitOrLoss' },
          },
        },
      ]).catch(() => []),

      // 26. Portfolio Items count
      PortfolioItem.countDocuments({}).catch(() => 0)
    ]);

    // Process Current Revenue Stats (E-commerce Orders + Corporate Orders)
    const corpCurr = (corporateRevenueStats as any[])?.[0] || {};
    const corpPrev = (prevCorporateRevenueStats as any[])?.[0] || {};

    const {
      totalRevenue: ecomRevenue = 0,
      totalDeliveryCharge = 0,
      salesCount: ecomSalesCount = 0,
      paidRevenue: ecomPaidRevenue = 0,
      totalCOGS: ecomCOGS = 0
    } = revenueStats[0] || {};

    const totalRevenue = ecomRevenue + (corpCurr.totalRevenue || 0);
    const salesCount = ecomSalesCount + (corpCurr.salesCount || 0);
    const paidRevenue = ecomPaidRevenue + (corpCurr.paidRevenue || 0);
    const totalCOGS = ecomCOGS + (corpCurr.totalCOGS || 0);

    // Process Previous Revenue Stats
    const {
      totalRevenue: prevEcomRevenue = 0,
      totalDeliveryCharge: prevDeliveryCharge = 0,
      salesCount: prevEcomSalesCount = 0,
      totalCOGS: prevEcomCOGS = 0
    } = prevRevenueStats[0] || {};

    const prevTotalRevenue = prevEcomRevenue + (corpPrev.totalRevenue || 0);
    const prevSalesCount = prevEcomSalesCount + (corpPrev.salesCount || 0);
    const prevTotalCOGS = prevEcomCOGS + (corpPrev.totalCOGS || 0);

    // Process Current Expense Stats
    let totalExpenses = 0;
    const expenseCategories: Record<string, number> = {};
    expenseStats.forEach((e: any) => {
      totalExpenses += e.total || 0;
      expenseCategories[e._id || 'Others'] = e.total || 0;
    });

    // Process Previous Expense Stats
    const prevTotalExpenses = prevExpenseStats[0]?.total || 0;

    const grossProfit = totalRevenue - totalCOGS - totalDeliveryCharge;
    const prevGrossProfit = prevTotalRevenue - prevTotalCOGS - prevDeliveryCharge;
    const netProfit = grossProfit - totalExpenses;

    // Dynamic Growth Rate Calculation
    const calcGrowth = (curr: number, prev: number) => {
      if (prev === 0) {
        return curr > 0 ? 100 : (curr < 0 ? -100 : 0);
      }
      return parseFloat((((curr - prev) / Math.abs(prev)) * 100).toFixed(1));
    };

    const growth = {
      revenue: calcGrowth(totalRevenue, prevTotalRevenue),
      expense: calcGrowth(totalExpenses, prevTotalExpenses),
      profit: calcGrowth(grossProfit, prevGrossProfit),
      orders: calcGrowth(salesCount, prevSalesCount),
    };

    // Process Order Workflow Status
    const statusMap: Record<string, { count: number; total: number }> = {};
    orderStatusStats.forEach((st: any) => {
      statusMap[st._id] = { count: st.count, total: st.totalAmount };
    });

    const pendingOrdersCount = statusMap['Order Placed']?.count || 0;
    const pendingOrdersAmount = statusMap['Order Placed']?.total || 0;
    const processingOrdersCount = (statusMap['Confirmed']?.count || 0) + (statusMap['Ready for Delivery']?.count || 0) + (statusMap['Released for Delivery']?.count || 0);
    const deliveredOrdersCount = statusMap['Delivered']?.count || 0;
    const cancelledOrdersCount = statusMap['Cancelled']?.count || 0;

    // Process Stock Value Stats
    const stockStats = stockValueStats[0] || { totalStockQuantity: 0, totalStockValue: 0, totalProductsCount: 0 };

    // Process Ledger Balances
    let cashBalance = 0;
    let bankBalance = 0;
    let mfsBalance = 0;
    let cashAccountsCount = 0;
    const bankAccountsList: any[] = [];
    let arBalance = 0;
    let apBalance = 0;

    (ledgerAccounts as any[]).forEach((acc: any) => {
      if (acc.code === 'AR') {
        arBalance = acc.currentBalance || 0;
        return;
      }
      if (acc.code === 'AP') {
        apBalance = acc.currentBalance || 0;
        return;
      }

      if (acc.code === 'CASH' || acc.category === 'Cash') {
        cashBalance += acc.currentBalance || 0;
        cashAccountsCount += 1;
      } else if (acc.category === 'MFS') {
        mfsBalance += acc.currentBalance || 0;
      } else if (acc.code === 'BANK' || acc.category === 'Bank') {
        bankBalance += acc.currentBalance || 0;
        bankAccountsList.push({ name: acc.name, balance: acc.currentBalance || 0 });
      }
    });

    // Process Reseller Balances
    const resellerWalletTotal = resellerWallets[0]?.totalWalletBalance || 0;
    const resellerPendingTotal = resellerWallets[0]?.totalPendingBalance || 0;
    const pendingPayoutsTotal = (pendingPayoutsStats as any[])?.[0]?.totalPendingPayouts || 0;
    const pendingPayoutsCount = (pendingPayoutsStats as any[])?.[0]?.count || 0;

    // Process Receivables (Prefer real-time Ledger AR live balance, fallback to due bills + pending uncollected orders)
    const billDueTotal = dueBillsStats[0]?.totalDueBills || 0;
    const pendingOrderReceivable = Math.max(0, totalRevenue - paidRevenue);
    const arAccount = (ledgerAccounts as any[]).find((acc: any) => acc.code === 'AR');
    const totalReceivable = arAccount ? (arAccount.currentBalance || 0) : (billDueTotal + pendingOrderReceivable);

    // Process Liabilities (Loans & Supplier Bills)
    const totalActiveLoansDue = (activeLoansStats as any[])?.[0]?.totalActiveLoansDue || 0;
    const supplierBillsDueTotal = (dueSupplierBillsStats as any[])?.[0]?.totalDueSupplierBills || 0;
    const supplierBillsDueCount = (dueSupplierBillsStats as any[])?.[0]?.count || 0;

    // Total Assets Calculation
    const totalLiquidBalance = cashBalance + bankBalance + mfsBalance;
    const totalAssetValue = stockStats.totalStockValue + totalReceivable + totalLiquidBalance;

    // Merge Expenses & Corporate Orders with Daily Chart Data + Last 7 Days Matrix
    const sevenDaysStart = new Date();
    sevenDaysStart.setDate(sevenDaysStart.getDate() - 6);
    sevenDaysStart.setHours(0, 0, 0, 0);

    const [allExpensesInRange, corpChartInRange, sevenDaysCorpOrders, billsChartInRange, sevenDaysClientBills] = await Promise.all([
      Expense.aggregate([
        {
          $match: {
            date: { $gte: startDate, $lte: endDate },
            type: { $ne: 'income' }
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            expense: { $sum: '$amount' }
          }
        }
      ]),
      CorporateOrder.aggregate([
        {
          $match: {
            status: { $ne: 'Cancelled' },
            orderDate: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$orderDate' } },
            revenue: { $sum: '$totalSales' },
            orders: { $sum: 1 },
            cogs: { $sum: '$totalPurchaseCost' },
          },
        },
      ]).catch(() => []),
      CorporateOrder.aggregate([
        {
          $match: {
            status: { $ne: 'Cancelled' },
            orderDate: { $gte: sevenDaysStart },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$orderDate' } },
            sales: { $sum: '$totalSales' },
            orders: { $sum: 1 },
            collected: { $sum: '$customerPaid' },
          },
        },
      ]).catch(() => []),
      Bill.aggregate([
        {
          $match: {
            documentType: 'bill',
            date: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            revenue: { $sum: '$total' },
            orders: { $sum: 1 },
          },
        },
      ]).catch(() => []),
      Bill.aggregate([
        {
          $match: {
            documentType: 'bill',
            date: { $gte: sevenDaysStart },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            sales: { $sum: '$total' },
            orders: { $sum: 1 },
            collected: { $sum: '$cashIn' },
          },
        },
      ]).catch(() => []),
    ]);

    const chartDateMap = new Map<string, any>();

    // 1. Seed e-commerce order statistics
    chartData.forEach((d: any) => {
      chartDateMap.set(d.date, {
        date: d.date,
        revenue: d.revenue || 0,
        orders: d.orders || 0,
        cogs: d.cogs || 0,
        profit: d.profit || 0,
        expense: 0,
        netIncome: d.profit || 0
      });
    });

    // 1b. Merge daily corporate order statistics
    (corpChartInRange as any[]).forEach((c: any) => {
      const dateKey = c._id;
      const rev = c.revenue || 0;
      const cogs = c.cogs || 0;
      const gross = rev - cogs;
      const existing = chartDateMap.get(dateKey);
      if (existing) {
        existing.revenue += rev;
        existing.orders += c.orders || 0;
        existing.cogs += cogs;
        existing.profit += gross;
        existing.netIncome = existing.profit - (existing.expense || 0);
      } else {
        chartDateMap.set(dateKey, {
          date: dateKey,
          revenue: rev,
          orders: c.orders || 0,
          cogs,
          profit: gross,
          expense: 0,
          netIncome: gross,
        });
      }
    });

    // 1c. Merge daily personal Client Bill statistics
    (billsChartInRange as any[]).forEach((b: any) => {
      const dateKey = b._id;
      const rev = b.revenue || 0;
      const existing = chartDateMap.get(dateKey);
      if (existing) {
        existing.revenue += rev;
        existing.orders += b.orders || 0;
        existing.profit += rev;
        existing.netIncome = existing.profit - (existing.expense || 0);
      } else {
        chartDateMap.set(dateKey, {
          date: dateKey,
          revenue: rev,
          orders: b.orders || 0,
          cogs: 0,
          profit: rev,
          expense: 0,
          netIncome: rev,
        });
      }
    });

    // 2. Merge daily expenses (including dates with expenses but no orders)
    allExpensesInRange.forEach((item: any) => {
      const dateKey = item._id;
      const expenseAmount = item.expense || 0;
      const existing = chartDateMap.get(dateKey);
      if (existing) {
        existing.expense = expenseAmount;
        existing.netIncome = (existing.profit || 0) - expenseAmount;
      } else {
        chartDateMap.set(dateKey, {
          date: dateKey,
          revenue: 0,
          orders: 0,
          cogs: 0,
          profit: 0,
          expense: expenseAmount,
          netIncome: -expenseAmount
        });
      }
    });

    const completeChartData = Array.from(chartDateMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // Build 7-Day Performance Matrix Table (E-Commerce + Corporate Orders + Expenses)
    const last7DaysMap = new Map();
    sevenDaysOrders.forEach((o: any) => {
      last7DaysMap.set(o._id, {
        sales: o.sales || 0,
        orders: o.orders || 0,
        collected: o.deliveredSales || 0,
        expense: 0
      });
    });

    (sevenDaysCorpOrders as any[]).forEach((c: any) => {
      const existing = last7DaysMap.get(c._id) || { sales: 0, orders: 0, collected: 0, expense: 0 };
      existing.sales += c.sales || 0;
      existing.orders += c.orders || 0;
      existing.collected += c.collected || 0;
      last7DaysMap.set(c._id, existing);
    });

    (sevenDaysClientBills as any[]).forEach((b: any) => {
      const existing = last7DaysMap.get(b._id) || { sales: 0, orders: 0, collected: 0, expense: 0 };
      existing.sales += b.sales || 0;
      existing.orders += b.orders || 0;
      existing.collected += b.collected || 0;
      last7DaysMap.set(b._id, existing);
    });

    sevenDaysExpenses.forEach((e: any) => {
      const existing = last7DaysMap.get(e._id) || { sales: 0, orders: 0, collected: 0, expense: 0 };
      existing.expense = e.expense || 0;
      last7DaysMap.set(e._id, existing);
    });

    const last7DaysList = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      const dDay = d.getDate().toString().padStart(2, '0');
      const dMonth = d.toLocaleString('en-US', { month: 'short' });
      const dYear = d.getFullYear();

      const dayData = last7DaysMap.get(dateKey) || { sales: 0, orders: 0, collected: 0, expense: 0 };
      last7DaysList.push({
        date: dateKey,
        displayDate: `${dDay} ${dMonth}, ${dYear}`,
        sales: dayData.sales,
        orders: dayData.orders,
        collected: dayData.collected,
        expense: dayData.expense,
        net: dayData.sales - dayData.expense
      });
    }

    return NextResponse.json({
      stats: {
        totalRevenue,
        paidRevenue,
        totalDeliveryCharge,
        salesCount,
        totalCOGS,
        totalExpenses,
        expenseCategories,
        grossProfit,
        netProfit,
        growth,
        totalCustomers: totalUsersCount,
        activeResellers: activeResellersCount,
        pendingResellers: pendingResellersCount,
        subscribersCount,
        pendingOrdersCount,
        pendingOrdersAmount,
        processingOrdersCount,
        deliveredOrdersCount,
        cancelledOrdersCount,
        totalStockQuantity: stockStats.totalStockQuantity,
        totalStockValue: stockStats.totalStockValue,
        totalProductsCount: totalAllProductsCount,
        motherProductsCount,
        resellerProductsCount,
        pendingApprovalProductsCount,
        cashBalance,
        bankBalance,
        mfsBalance,
        totalLiquidBalance,
        cashAccountsCount,
        bankAccountsList,
        resellerWalletTotal,
        resellerPendingTotal,
        pendingPayoutsTotal,
        pendingPayoutsCount,
        billDueTotal,
        totalReceivable,
        totalAssetValue,
        totalActiveLoansDue,
        supplierBillsDueTotal,
        supplierBillsDueCount
      },
      lowStockProducts,
      chartData: completeChartData,
      last7DaysStats: last7DaysList,
      topSellers: await getTopSellers(startDate, endDate),
      magpieBusiness: (() => {
        const corpSum = (allCorpOrdersSummary as any[])?.[0] || {};
        const trendMap = new Map<string, any>();
        for (const row of (corpMonthlyTrendRaw as any[]) || []) {
          trendMap.set(row._id, row);
        }
        const monthlyTrend = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(new Date().getFullYear(), new Date().getMonth() - i, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const label = d.toLocaleString('en-US', { month: 'short' });
          const r = trendMap.get(key);
          monthlyTrend.push({
            month: label,
            sales: Math.round(r?.sales || 0),
            cost: Math.round(r?.cost || 0),
            profit: Math.round(r?.profit || 0),
            orders: r?.orders || 0,
          });
        }

        const qMap: Record<string, number> = {};
        let qTotal = 0;
        for (const row of (quotationStatusCounts as any[]) || []) {
          qMap[row._id || 'Pending'] = row.count || 0;
          qTotal += row.count || 0;
        }

        const partners = (partnersList as any[]) || [];
        const activePartners = partners.filter((p) => p.status === 'active');
        const totalCapital = partners.reduce((s, p) => s + (p.capitalBalance || 0), 0);
        const totalProfitEarned = partners.reduce((s, p) => s + (p.totalProfitEarned || 0), 0);
        const totalProfitPaid = partners.reduce((s, p) => s + (p.totalProfitPaid || 0), 0);
        const totalDueProfit = Math.max(0, totalProfitEarned - totalProfitPaid);
        const totalLoanBalance = partners.reduce((s, p) => s + (p.loanBalance || 0), 0);

        const distMap: Record<string, { count: number; totalNet: number }> = {};
        for (const row of (profitDistStats as any[]) || []) {
          distMap[row._id || 'pending'] = { count: row.count || 0, totalNet: row.totalNet || 0 };
        }

        return {
          corporate: {
            totalOrders: corpSum.totalOrders || 0,
            totalSales: Math.round(corpSum.totalSales || 0),
            totalCost: Math.round(corpSum.totalCost || 0),
            netProfit: Math.round(corpSum.netProfit || 0),
            customerDue: Math.round(corpSum.customerDue || 0),
            supplierPayable: Math.round(corpSum.supplierPayable || 0),
            byStatus: ((corpOrdersByStatus as any[]) || []).map((r) => ({
              status: r._id || 'Confirmed',
              count: r.count || 0,
              sales: Math.round(r.sales || 0),
            })),
            monthlyTrend,
          },
          quotations: {
            total: qTotal,
            pending: (qMap['Pending'] || 0) + (qMap['New'] || 0),
            quoted: qMap['Quoted'] || 0,
            converted: qMap['Converted'] || 0,
          },
          partners: {
            activeCount: activePartners.length,
            totalCount: partners.length,
            totalCapital: Math.round(totalCapital),
            totalProfitEarned: Math.round(totalProfitEarned),
            totalProfitPaid: Math.round(totalProfitPaid),
            totalDueProfit: Math.round(totalDueProfit),
            totalLoanBalance: Math.round(totalLoanBalance),
            shares: partners.map((p) => ({
              name: p.name,
              capital: Math.round(p.capitalBalance || 0),
              profitShare: p.profitSharePercent || 0,
            })),
          },
          approvals: {
            pendingPartnerTx: Number(pendingPartnerTxCount || 0),
            pendingDistributions: distMap['pending']?.count || 0,
          },
          distributions: {
            totalDistributed: Math.round(distMap['approved']?.totalNet || 0),
            count: distMap['approved']?.count || 0,
          },
          portfolioCount: Number(portfolioCount || 0),
        };
      })()
    });
  } catch (error) {
    console.error('Dashboard Stats Error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
