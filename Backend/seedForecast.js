import "dotenv/config";
import mongoose from "mongoose";
import orderModel from "./models/orderModel.js";
import productModel from "./models/productModel.js";

const MONGO_URL = process.env.MONGO_URL;
const DUMMY_USER = "dummy_seed_forecast";

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const monthStarts = () => {
  const now = new Date();
  const starts = [];
  // 6 completed months back + current month = 7 months of data
  for (let i = 6; i >= 0; i--) {
    starts.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)));
  }
  return starts;
};

const main = async () => {
  await mongoose.connect(MONGO_URL);
  console.log("connected");

  // clean previous dummy orders
  const del = await orderModel.deleteMany({ userId: DUMMY_USER });
  console.log("deleted previous dummy orders:", del.deletedCount);

  const products = await productModel.find({}).lean();
  if (!products.length) {
    console.log("no products found; aborting");
    process.exit(1);
  }
  console.log("products:", products.length);

  const starts = monthStarts();
  let inserted = 0;

  for (const start of starts) {
    const daysInMonth = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)
    ).getUTCDate();

    // 3-6 orders per month
    const ordersThisMonth = rand(3, 6);
    for (let o = 0; o < ordersThisMonth; o++) {
      const day = rand(1, daysInMonth);
      const date = new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), day, rand(0, 23), rand(0, 59))
      );

      // pick 1-3 random products
      const count = rand(1, 3);
      const chosen = [];
      const used = new Set();
      while (chosen.length < count) {
        const p = products[rand(0, products.length - 1)];
        if (used.has(String(p._id))) continue;
        used.add(String(p._id));
        chosen.push(p);
      }

      const items = chosen.map((p) => ({
        _id: String(p._id),
        name: p.name,
        price: p.price,
        image: p.image,
        quantity: rand(1, 4),
      }));

      const amount = items.reduce((t, i) => t + i.price * i.quantity, 0) + 100;
      const methods = ["COD", "Razorpay", "Esewa", "Khalti"];
      const method = methods[rand(0, methods.length - 1)];

      await orderModel.create({
        userId: DUMMY_USER,
        items,
        amount,
        address: {
          firstName: "Dummy",
          lastName: "Customer",
          email: "dummy@test.com",
          city: "Kathmandu",
          state: "Bagmati",
          phone: "9800000000",
        },
        paymentMethod: method,
        payment: method === "COD" ? false : true,
        status: method === "COD" ? "OrderPlaced" : "OrderPlaced",
        inventoryState: "committed",
        date,
      });
      inserted++;
    }
  }

  console.log("inserted dummy orders:", inserted);
  await mongoose.disconnect();
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});