export function getCompletedMonthKeys(now = new Date(), count = 6) {
  return Array.from({ length: count }, (_, index) => {
    const month = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - count + index, 1)
    );
    return month.toISOString().slice(0, 7);
  });
}

export function getMonthKey(date) {
  return date.toISOString().slice(0, 7);
}

export function buildProductSalesHistory(products, sales, months, currentMonth) {
  const salesByProductMonth = new Map(
    sales.map((sale) => [
      `${sale._id.productId}:${sale._id.month}`,
      sale.unitsSold,
    ])
  );

  return products.map((product) => {
    const productId = String(product._id);
    return {
      ...product,
      monthlySales: months.map(
        (month) => salesByProductMonth.get(`${productId}:${month}`) || 0
      ),
      currentMonthSales:
        salesByProductMonth.get(`${productId}:${currentMonth}`) || 0,
    };
  });
}
