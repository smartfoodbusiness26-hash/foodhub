export const sampleOrders = [
  {
    id: 1,
    orderNumber: "FH-20261124-0001",
    restaurant: "The Hungry Fork",
    date: "November 24, 2026",
    items: [
      { name: "Classic Chicken Burger", quantity: 2 },
      { name: "Beef Burger", quantity: 1 }
    ],
    total: 480,
    paymentMethod: "Cash on Delivery",
    status: "Pending Confirmation"
  },
  {
    id: 2,
    orderNumber: "FH-20261123-0002",
    restaurant: "The Hungry Fork",
    date: "November 23, 2026",
    items: [
      { name: "Chicken Rice Meal", quantity: 1 },
      { name: "Iced Tea", quantity: 2 }
    ],
    total: 320,
    paymentMethod: "GCash",
    status: "Delivered"
  },
  {
    id: 3,
    orderNumber: "FH-20261122-0003",
    restaurant: "The Hungry Fork",
    date: "November 22, 2026",
    items: [
      { name: "Pork Sisig", quantity: 1 },
      { name: "French Fries", quantity: 1 }
    ],
    total: 290,
    paymentMethod: "Cash on Delivery",
    status: "Cancelled"
  }
];
