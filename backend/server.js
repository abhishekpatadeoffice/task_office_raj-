import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config({ path: "./.env.development" });

// Import routes
import usersRoutes from "./modules/user/user.route.js";
import roleRoutes from "./modules/master/role/role.route.js";
import departmentRoutes from "./modules/master/department/department.route.js";
import customerRoutes from "./modules/master/customer/customer.route.js";
import skillSetRoutes from "./modules/master/skillset/skillset.route.js";
import paymentRoutes from "./modules/master/payment/payment.routr.js";
import userLeavesRoutes from "./modules/master/userLeaves/userLeaves.route.js";
import inventoryRoutes from "./modules/inventory/inventory.route.js";
import enquiryRoutes from "./modules/enquiry/enquiry.route.js";
import eventRoutes from "./modules/event/event.route.js";
import dashboardRoutes from "./modules/dashboard/dashboard.route.js";
import { activityLog } from "./middleware/activityLog.js";
import { startNotificationScheduler } from "./modules/notification/notification.scheduler.js";
import { verifyMailer } from "./util/mailer.js";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 5086;

// Secure HTTP Headers
app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: "cross-origin"
        }
    })
);

// Static files
app.use(express.static(path.join(__dirname, "files")));

// Increase JSON & URL-encoded body size limit (e.g., 10mb)
app.use(bodyParser.json({ limit: "10mb" }));
app.use(bodyParser.urlencoded({ limit: "10mb", extended: true }));

const allowedOrigins = [
    "http://172.16.15.78:3068", "http://localhost:4200", "https://app.rajpalproductions.com:5087", "https://app.rajpalproduction.com:5086","https://103.149.113.100:5087","https://103.149.113.100:5086","https://app.rajpalproductions.com", "https://172.16.15.122"

];

// CORS
app.use(
    cors({
        origin: function (origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error("CORS not allowed for this origin"));
            }
        },

        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true
    })
);

// Track every API hit for usage analytics
app.use(activityLog);

// Routes

app.use("/api/users", usersRoutes);
app.use("/api/master/role", roleRoutes)
app.use("/api/master/department", departmentRoutes);
app.use("/api/master/customer", customerRoutes);
app.use("/api/master/skillSet", skillSetRoutes);
app.use("/api/master/payment", paymentRoutes);
app.use("/api/master/userLeaves", userLeavesRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/enquiry", enquiryRoutes);
app.use("/api", eventRoutes);
app.use("/api/dashboard", dashboardRoutes);


// Start server
// app.listen(PORT, () => {
//     console.log(`Server is listening on port ${PORT}`);
// });


app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on port ${PORT}`);

    startNotificationScheduler();

    verifyMailer().then((result) => {
        if (result.ok) {
            console.log("[mail] SMTP ready - emails will be sent");
        } else {
            console.warn(`[mail] SMTP not ready: ${result.reason}`);
        }
    });
});

 

