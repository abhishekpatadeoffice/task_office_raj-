import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import inventoryController from "./inventory.controller.js";
import inventoryValidation from "./inventory.validation.js";
import { validateRequest } from "../../util/validateRequest.js";

const router = express.Router();
const equipmentUploadPath = "files/equipment";

if (!fs.existsSync(equipmentUploadPath)) {
    fs.mkdirSync(equipmentUploadPath, { recursive: true });
}

const equipmentStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, equipmentUploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now();
        const extension = path.extname(file.originalname);
        const basename = path.basename(file.originalname, extension).replace(/\s+/g, "");
        cb(null, `${basename}-${uniqueSuffix}${extension}`);
    }
});

const uploadEquipmentAttachments = multer({ storage: equipmentStorage }).any();
const uploadInventoryExcel = multer({ storage: multer.memoryStorage() }).fields([{ name: "excel", maxCount: 1 }, { name: "file", maxCount: 1 }]);

// -------------------- INVENTORY ROUTES --------------------
router.post("/createEquipment", uploadEquipmentAttachments, validateRequest(inventoryValidation.createEquipment), inventoryController.createEquipment);
router.post("/bulkUploadEquipment", uploadInventoryExcel, inventoryController.bulkUploadEquipment);
router.post("/getEquipmentList", validateRequest(inventoryValidation.getEquipmentList), inventoryController.getEquipmentList);
router.get("/getEquipmentById/:equipment_id", validateRequest(inventoryValidation.getEquipmentById), inventoryController.getEquipmentById);
router.get("/downloadEquipmentBarcode/:equipment_id", validateRequest(inventoryValidation.downloadEquipmentBarcode), inventoryController.downloadEquipmentBarcode);
router.post("/getEquipmentInventory", validateRequest(inventoryValidation.getEquipmentInventory), inventoryController.getEquipmentInventory);
router.get("/getEquipmentLifecycle/:equipment_id", validateRequest(inventoryValidation.getEquipmentLifecycle), inventoryController.getEquipmentLifecycle);
router.get("/getEquipmentDashboard", validateRequest(inventoryValidation.getEquipmentDashboard), inventoryController.getEquipmentDashboard);
router.get("/getAllEquipmentDropdown", inventoryController.getAllEquipmentDropdown);
router.put("/updateEquipment/:equipment_id", uploadEquipmentAttachments, validateRequest(inventoryValidation.updateEquipment), inventoryController.updateEquipment);
router.post("/downloadInventoryExcel", inventoryController.downloadInventoryExcel);

export default router;
