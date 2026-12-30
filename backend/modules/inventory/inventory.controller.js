import PDFDocument from "pdfkit";
import XLSX from "xlsx-js-style";
import query, { pool } from "../../util/db.js";
import { notifyEquipmentAdded } from "../notification/notification.service.js";
import { E164_REGEX } from "../../util/phoneValidation.js";

const actorId = (req) => req.user?.id ?? req.user?.user_id ?? null;
const barcodePrefix = "EMS-EQP";
const formatExcelDate = (value) => value ? new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
const code39Patterns = {
    "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn",
    A: "wnnnnwnnw", B: "nnwnnwnnw", C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn", G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
    K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww", O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn", S: "nnwnnnwwn", T: "nnnnwnwwn",
    U: "wwnnnnnnw", V: "nwwnnnnnw", W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn", "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "$": "nwnwnwnnn", "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn", "*": "nwnnwnwnn"
};
const attachmentTypes = {
    invoice: "Invoice",
    purchase_invoice: "Purchase Invoice",
    warranty_card: "Warranty Card",
    extended_warranty_card: "Extended Warranty Card",
    equipment_image: "Equipment Image",
    user_manual: "User Manual",
    insurance: "Insurance",
    service_report: "Service Report",
    calibration_certificate: "Calibration Certificate",
    other: "Other"
};

const generateEquipmentBarcode = (equipmentId) => `${barcodePrefix}-${equipmentId}`;

const drawCode39Barcode = (doc, value, x, y, options = {}) => {
    const barcodeValue = `*${String(value).toUpperCase()}*`;
    const narrow = options.narrow || 1.7;
    const wide = options.wide || narrow * 3;
    const height = options.height || 70;
    let currentX = x;

    doc.save().fillColor("#000000");

    for (const char of barcodeValue) {
        const pattern = code39Patterns[char];
        if (!pattern) continue;

        for (let index = 0; index < pattern.length; index++) {
            const width = pattern[index] === "w" ? wide : narrow;
            const isBar = index % 2 === 0;
            if (isBar) doc.rect(currentX, y, width, height).fill();
            currentX += width;
        }

        currentX += narrow;
    }

    doc.restore();
    return currentX - x;
};

const getAttachmentType = (fieldName = "") => {
    const normalized = fieldName.trim().toLowerCase().replace(/\s+/g, "_").replace(/-/g, "_");
    return attachmentTypes[normalized] || Object.values(attachmentTypes).find((type) => type.toLowerCase() === fieldName.trim().toLowerCase()) || "Other";
};

const attachmentTypeKeySql = `CASE
    WHEN attachment_type = 'Invoice' THEN 'invoice'
    WHEN attachment_type = 'Purchase Invoice' THEN 'purchase_invoice'
    WHEN attachment_type = 'Warranty Card' THEN 'warranty_card'
    WHEN attachment_type = 'Extended Warranty Card' THEN 'extended_warranty_card'
    WHEN attachment_type = 'Equipment Image' THEN 'equipment_image'
    WHEN attachment_type = 'User Manual' THEN 'user_manual'
    WHEN attachment_type = 'Insurance' THEN 'insurance'
    WHEN attachment_type = 'Service Report' THEN 'service_report'
    WHEN attachment_type = 'Calibration Certificate' THEN 'calibration_certificate'
    ELSE 'other'
END`;

const normalizeHeader = (header) => String(header || "").trim().toLowerCase().replace(/\s+/g, "_");
const cleanString = (value) => {
    if (value === undefined || value === null) return null;
    const cleaned = String(value).trim();
    return cleaned === "" ? null : cleaned;
};
const cleanPhoneNumber = (value) => {
    if (value === undefined || value === null) return null;
    const trimmed = String(value).trim();
    const hasCountryCode = trimmed.startsWith("+");
    const digits = trimmed.replace(/\D/g, "");
    if (!digits) return null;
    return hasCountryCode ? `+${digits}` : digits;
};
const parseNumber = (value, defaultValue = null) => {
    if (value === undefined || value === null || value === "") return defaultValue;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : defaultValue;
};
const parseInteger = (value, defaultValue = null) => {
    const parsed = parseNumber(value, defaultValue);
    return Number.isInteger(parsed) ? parsed : defaultValue;
};
const normalizeOwnershipType = (value) => {
    const cleaned = cleanString(value);
    if (!cleaned) return null;

    const normalized = cleaned.toLowerCase().replace(/^["']|["']$/g, "").replace(/[\s-]+/g, "_");
    if (["owned", "own", "in_house", "inhouse"].includes(normalized)) return "Owned";
    if (normalized === "rental") return "Rental";
    return cleaned;
};
const findOwnershipType = (...values) => {
    for (const value of values) {
        const ownershipType = normalizeOwnershipType(value);
        if (["Owned", "Rental"].includes(ownershipType)) return ownershipType;
    }
    return null;
};
const normalizeBulkEquipmentRow = (row) => {
    const normalized = {};
    for (const [header, value] of Object.entries(row)) normalized[normalizeHeader(header)] = value;

    if (Object.keys(normalized).some((key) => key.startsWith("__empty"))) {
        const values = Object.values(row);
        return {
            equipment_name: cleanString(values[1]),
            category: cleanString(values[0]),
            brand: cleanString(values[2]),
            model: cleanString(values[3]),
            serial_no: cleanString(values[4]),
            vendor_name: cleanString(values[5]),
            vendor_email: cleanString(values[6]),
            vendor_mobileno: cleanPhoneNumber(values[7]),
            price_per_day: parseNumber(values[8], 0),
            total_quantity: parseInteger(values[9], 1),
            ownership_type: findOwnershipType(values[10], ...values),
            description: cleanString(values[11])
        };
    }

    return {
        equipment_name: cleanString(normalized.equipment_name || normalized.name),
        category: cleanString(normalized.category),
        brand: cleanString(normalized.brand),
        model: cleanString(normalized.model),
        serial_no: cleanString(normalized.serial_no || normalized.serial_number),
        vendor_name: cleanString(normalized.vendor_name),
        vendor_email: cleanString(normalized.vendor_email),
        vendor_mobileno: cleanPhoneNumber(normalized.vendor_mobileno || normalized.vendor_mobile_no || normalized.vendor_mobile || normalized.vendor_contact),
        price_per_day: parseNumber(normalized.price_per_day || normalized.per_day_price, 0),
        total_quantity: parseInteger(normalized.total_quantity || normalized.quantity, 1),
        ownership_type: findOwnershipType(normalized.ownership_type || normalized.ownership, normalized.description),
        description: cleanString(normalized.description)
    };
};
const validateBulkEquipment = (equipment) => {
    if (!equipment.equipment_name || !equipment.ownership_type) return "equipment_name and ownership_type are required";
    if (!["Owned", "Rental"].includes(equipment.ownership_type)) return "ownership_type must be Owned or Rental";
    if (equipment.ownership_type === "Rental" && !equipment.vendor_name) return "vendor_name is required for rental equipment";
    if (equipment.vendor_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(equipment.vendor_email)) return "Please enter a valid vendor email address";
    if (equipment.vendor_mobileno && !E164_REGEX.test(equipment.vendor_mobileno)) return "vendor_mobileno must include the country code in international format, e.g. +919876543210";
    if (equipment.price_per_day < 0) return "price_per_day cannot be negative";
    if (!Number.isInteger(equipment.total_quantity) || equipment.total_quantity < 1) return "total_quantity must be at least 1";
    return null;
};
const isBulkEquipmentHeaderRow = (equipment) => {
    const headerValues = [equipment.category, equipment.equipment_name, equipment.brand, equipment.model, equipment.serial_no, equipment.vendor_name, equipment.description].filter(Boolean).map((value) => String(value).trim().toLowerCase());
    const knownHeaders = new Set(["category", "equipment_name", "equipment name", "name", "brand", "model", "serial_no", "serial no", "serial_number", "vendor_name", "vendor name", "vendor_email", "vendor email", "vendor_mobileno", "vendor mobileno", "vendor_contact", "price_per_day", "price per day", "per_day_price", "total_quantity", "quantity", "ownership_type", "ownership", "description"]);
    return headerValues.length >= 3 && headerValues.filter((value) => knownHeaders.has(value)).length >= 3;
};
const insertBulkEquipmentWithStock = async (client, equipment, createdBy) => {
    const { rows } = await client.query(
        `INSERT INTO mst_equipment (equipment_name, category, brand, model, serial_no, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day, total_quantity, description, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING equipment_id, equipment_name, category, brand, model, serial_no, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day, total_quantity, description, status, created_by, created_at`,
        [equipment.equipment_name, equipment.category, equipment.brand, equipment.model, equipment.serial_no, equipment.ownership_type, equipment.vendor_name, equipment.vendor_email, equipment.vendor_mobileno, equipment.price_per_day, equipment.total_quantity, equipment.description, createdBy]
    );
    const inserted = rows[0];
    const barcodeValue = generateEquipmentBarcode(inserted.equipment_id);
    const { rows: barcodeRows } = await client.query(
        `UPDATE mst_equipment
         SET barcode_value = $1
         WHERE equipment_id = $2
         RETURNING equipment_id, equipment_name, category, brand, model, serial_no, barcode_value, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day, total_quantity, description, status, created_by, created_at`,
        [barcodeValue, inserted.equipment_id]
    );
    await client.query(
        `INSERT INTO trn_equipment_stock (equipment_id, total_qty, available_qty, in_use_qty, maintenance_qty)
         VALUES ($1, $2, $2, 0, 0)`,
        [inserted.equipment_id, equipment.total_quantity]
    );
    await client.query(
        `INSERT INTO trn_equipment_log (equipment_id, action_type, qty, remarks, created_by)
         VALUES ($1, 'Added', $2, $3, $4)`,
        [inserted.equipment_id, equipment.total_quantity, "Bulk inventory upload", createdBy]
    );
    return barcodeRows[0];
};

const insertEquipmentAttachments = async (client, equipmentId, files = [], userId) => {
    for (const file of files) {
        const attachmentType = getAttachmentType(file.fieldname);
        await client.query(
            `INSERT INTO det_equipment_attachment (equipment_id, attachment_type, file_name, file_path, created_by)
             VALUES ($1, $2, $3, $4, $5)`,
            [equipmentId, attachmentType, file.originalname || file.filename, `equipment/${file.filename}`, userId]
        );
    }
};

const INVENTORY = {
    async createEquipment(req, res) {
        let client;
        try {
            const { equipment_name, category, brand, model, serial_no, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day = 0, total_quantity = 1, description } = req.body;
            const createdBy = actorId(req);
            const files = Array.isArray(req.files) ? req.files : [];
            client = await pool.connect();
            await client.query("BEGIN");
            const { rows } = await client.query(
                `INSERT INTO mst_equipment (equipment_name, category, brand, model, serial_no, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day, total_quantity, description, created_by)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                 RETURNING equipment_id, equipment_name, category, brand, model, serial_no, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day, total_quantity, description, status, created_by, created_at`,
                [equipment_name, category || null, brand || null, model || null, serial_no || null, ownership_type, vendor_name || null, vendor_email || null, vendor_mobileno || null, price_per_day, total_quantity, description || null, createdBy]
            );
            const barcodeValue = generateEquipmentBarcode(rows[0].equipment_id);
            const barcodeRows = await client.query(
                `UPDATE mst_equipment
                 SET barcode_value = $1
                 WHERE equipment_id = $2
                 RETURNING equipment_id, equipment_name, category, brand, model, serial_no, barcode_value, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day, total_quantity, description, status, created_by, created_at`,
                [barcodeValue, rows[0].equipment_id]
            );
            await client.query(
                `INSERT INTO trn_equipment_stock (equipment_id, total_qty, available_qty, in_use_qty, maintenance_qty)
                 VALUES ($1, $2, $2, 0, 0)`,
                [rows[0].equipment_id, total_quantity]
            );
            await insertEquipmentAttachments(client, rows[0].equipment_id, files, createdBy);
             await client.query(`INSERT INTO trn_equipment_log (equipment_id, action_type, qty, remarks, created_by) VALUES ($1,'Added',$2,$3,$4)`, [rows[0].equipment_id, total_quantity, "Initial inventory", createdBy]);
            await client.query("COMMIT");
            // Email: 9A New Equipment Added (inventory admin)
            notifyEquipmentAdded({ equipmentIds: [rows[0].equipment_id], actorId: createdBy });
            return res.status(201).json({ status: true, message: "Equipment created successfully", data: { ...barcodeRows.rows[0], attachments_uploaded: files.length } });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            if (error.code === "23505") {
                return res.status(400).json({ status: false, message: "Equipment serial number already exists" });
            }
            return res.status(500).json({ status: false, message: "Unable to create equipment" });
        } finally {
            if (client) client.release();
        }
    },

    async bulkUploadEquipment(req, res) {
        const file = req.file || req.files?.[0] || req.files?.excel?.[0] || req.files?.file?.[0];

        if (!file) {
            return res.status(400).json({ status: false, message: "Excel file is required" });
        }

        if (!file.buffer) {
            return res.status(400).json({ status: false, message: "Excel file must be uploaded from form-data" });
        }

        const client = await pool.connect();

        try {
            const workbook = XLSX.read(file.buffer, { type: "buffer", cellDates: true });
            const sheetName = workbook.SheetNames[0];

            if (!sheetName) {
                return res.status(400).json({ status: false, message: "Excel file does not contain any sheets" });
            }

            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: null, raw: true });

            if (!rows.length) {
                return res.status(400).json({ status: false, message: "Excel file does not contain equipment data" });
            }

            const createdBy = actorId(req);
            const insertedEquipment = [];
            const failedRows = [];
            const uploadedSerialNumbers = new Set();

            for (let index = 0; index < rows.length; index++) {
                const rowNumber = index + 2;
                const equipment = normalizeBulkEquipmentRow(rows[index]);

                if (isBulkEquipmentHeaderRow(equipment)) {
                    continue;
                }

                const validationError = validateBulkEquipment(equipment);
                if (validationError) {
                    failedRows.push({ row: rowNumber, message: validationError, parsed_data: equipment });
                    continue;
                }

                const serialKey = equipment.serial_no?.toLowerCase();
                if (serialKey && uploadedSerialNumbers.has(serialKey)) {
                    failedRows.push({ row: rowNumber, message: "Duplicate serial number in uploaded Excel", parsed_data: equipment });
                    continue;
                }

                if (serialKey) {
                    const { rows: serialFound } = await client.query(
                        `SELECT 1
                         FROM mst_equipment
                         WHERE serial_no = $1`,
                        [equipment.serial_no]
                    );
                    if (serialFound.length) {
                        failedRows.push({ row: rowNumber, message: "Equipment serial number already exists", parsed_data: equipment });
                        continue;
                    }
                }

                await client.query("BEGIN");

                try {
                    const inserted = await insertBulkEquipmentWithStock(client, equipment, createdBy);
                    await client.query("COMMIT");

                    if (serialKey) uploadedSerialNumbers.add(serialKey);

                    insertedEquipment.push({
                        equipment_id: inserted.equipment_id,
                        equipment_name: inserted.equipment_name,
                        category: inserted.category,
                        model: inserted.model,
                        serial_no: inserted.serial_no,
                        barcode_value: inserted.barcode_value,
                        total_quantity: inserted.total_quantity
                    });
                } catch (error) {
                    await client.query("ROLLBACK");
                    failedRows.push({
                        row: rowNumber,
                        message: error.code === "23505" ? "Equipment serial number already exists" : error.message || "Unable to insert equipment",
                        parsed_data: equipment
                    });
                }
            }

            if (failedRows.length) {
                console.log("Bulk equipment upload failed rows:", failedRows);
            }

            // Email: 9A New Equipment Added (one mail listing all uploaded items)
            if (insertedEquipment.length) {
                notifyEquipmentAdded({ equipmentIds: insertedEquipment.map((item) => item.equipment_id), actorId: createdBy });
            }

            return res.status(200).json({
                status: true,
                message: "Bulk equipment upload processed",
                data: {
                    total_rows: rows.length,
                    inserted_count: insertedEquipment.length,
                    failed_count: failedRows.length,
                    inserted_equipment: insertedEquipment,
                    failed_rows: failedRows
                }
            });

        } catch (error) {
            console.error("Bulk Equipment Upload Error:", error);
            return res.status(500).json({ status: false, message: "Something went wrong" });
        } finally {
            client.release();
        }
    },

    async getEquipmentList(req, res) {
        try {
            const { search = "", category, ownership_type, status, page = 1, limit = 10 } = req.body;
            const conditions = [];
            const values = [];
            const add = (condition, value) => { values.push(value); conditions.push(condition.replace("?", `$${values.length}`)); };
            if (search) {
                values.push(`%${search}%`);
                conditions.push(`(e.equipment_name ILIKE $${values.length} OR e.brand ILIKE $${values.length} OR e.model ILIKE $${values.length} OR e.serial_no ILIKE $${values.length} OR e.barcode_value ILIKE $${values.length})`);
            }
            if (category) add(`e.category = ?`, category);
            if (ownership_type) add(`e.ownership_type = ?`, ownership_type);
            if (status !== undefined) add(`e.status = ?`, status);
            const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
            const { rows: countRows } = await query(
                `SELECT COUNT(*)::int AS total
                 FROM mst_equipment e
                 ${where}`,
                values
            );
            const total = countRows[0].total;
            const { rows } = await query(
                `SELECT e.equipment_id, e.equipment_name, e.category, e.brand, e.model, e.serial_no, e.barcode_value, e.ownership_type, e.vendor_name, e.vendor_email, e.vendor_mobileno, e.price_per_day, e.total_quantity, e.description, e.status, e.created_at, COALESCE(s.total_qty, 0) AS total_qty, COALESCE(s.available_qty, 0) AS available_qty, COALESCE(s.in_use_qty, 0) AS in_use_qty, COALESCE(s.maintenance_qty, 0) AS maintenance_qty, CASE WHEN COALESCE(s.available_qty, 0) > 0 THEN 'Available' WHEN COALESCE(s.in_use_qty, 0) > 0 THEN 'In Use' ELSE 'Maintenance' END AS inventory_status, COALESCE(att.attachments, '[]'::json) AS attachments
                 FROM mst_equipment e
                 LEFT JOIN trn_equipment_stock s ON s.equipment_id = e.equipment_id
                 LEFT JOIN LATERAL (
                    SELECT json_agg(json_build_object('equipment_attachment_id', equipment_attachment_id, 'attachment_type', ${attachmentTypeKeySql}, 'file_name', file_name, 'file_path', file_path, 'remarks', remarks, 'created_at', created_at) ORDER BY created_at DESC) AS attachments
                    FROM det_equipment_attachment
                    WHERE equipment_id = e.equipment_id AND status = TRUE
                 ) att ON TRUE
                 ${where}
                 ORDER BY e.created_at DESC
                 LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
                [...values, limit, (page - 1) * limit]
            );
            const allTotal = await query(
                `SELECT COUNT(*)::int AS total
                 FROM mst_equipment`
            );
            return res.status(200).json({ status: true, message: "Equipment list fetched successfully", data: rows, pagination: { allTotal: allTotal.rows[0].total, total, page, limit, total_pages: Math.ceil(total / limit), has_next_page: page * limit < total, has_previous_page: page > 1 } });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch equipment list" });
        }
    },

    async getEquipmentById(req, res) {
        try {
            const { equipment_id } = req.params;
            const { rows } = await query(
                `SELECT e.equipment_id, e.equipment_name, e.category, e.brand, e.model, e.serial_no, e.barcode_value, e.ownership_type, e.vendor_name, e.vendor_email, e.vendor_mobileno, e.price_per_day, e.total_quantity, e.description, e.status, e.created_by, e.created_at, e.updated_by, e.updated_at, COALESCE(s.total_qty, 0) AS total_qty, COALESCE(s.available_qty, 0) AS available_qty, COALESCE(s.in_use_qty, 0) AS in_use_qty, COALESCE(s.maintenance_qty, 0) AS maintenance_qty, COALESCE(att.attachments, '[]'::json) AS attachments
                 FROM mst_equipment e
                 LEFT JOIN trn_equipment_stock s ON s.equipment_id = e.equipment_id
                 LEFT JOIN LATERAL (
                    SELECT json_agg(json_build_object('equipment_attachment_id', equipment_attachment_id, 'attachment_type', ${attachmentTypeKeySql}, 'file_name', file_name, 'file_path', file_path, 'remarks', remarks, 'created_at', created_at) ORDER BY created_at DESC) AS attachments
                    FROM det_equipment_attachment
                    WHERE equipment_id = e.equipment_id AND status = TRUE
                 ) att ON TRUE
                 WHERE e.equipment_id = $1`,
                [equipment_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Equipment not found" });
            }
            return res.status(200).json({ status: true, message: "Equipment fetched successfully", data: rows[0] });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch equipment" });
        }
    },

    async getEquipmentInventory(req, res) {
        try {
            const { search = "", category, ownership_type, page = 1, limit = 10 } = req.body;
            const conditions = [];
            const values = [];
            if (search) { values.push(`%${search}%`); conditions.push(`(e.equipment_name ILIKE $${values.length} OR e.brand ILIKE $${values.length} OR e.model ILIKE $${values.length} OR e.serial_no ILIKE $${values.length} OR e.barcode_value ILIKE $${values.length})`); }
            if (category) { values.push(category); conditions.push(`e.category = $${values.length}`); }
            if (ownership_type) { values.push(ownership_type); conditions.push(`e.ownership_type = $${values.length}`); }
            const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
            const count = await query(
                `SELECT COUNT(*)::int AS total
                 FROM mst_equipment e
                 ${where}`,
                values
            );
            const total = count.rows[0].total;
            const { rows } = await query(
                `SELECT e.equipment_id, e.equipment_name, e.category, e.brand, e.model, e.serial_no, e.barcode_value, e.ownership_type, e.price_per_day, e.total_quantity, e.status, COALESCE(stock.total_qty, 0) AS total_qty, COALESCE(stock.available_qty, 0) AS available_qty, COALESCE(stock.in_use_qty, 0) AS in_use_qty, COALESCE(stock.maintenance_qty, 0) AS maintenance_qty, active.event_equipment_assignment_id, active.assignment_status, active.assigned_at, active.returned_at, active.event_id, active.event_name, active.customer_name, active.tentative_date, active.expected_available_datetime, COALESCE(att.attachments, '[]'::json) AS attachments
                 FROM mst_equipment e
                 LEFT JOIN trn_equipment_stock stock ON stock.equipment_id = e.equipment_id
                 LEFT JOIN LATERAL (
                    SELECT json_agg(json_build_object('equipment_attachment_id', equipment_attachment_id, 'attachment_type', ${attachmentTypeKeySql}, 'file_name', file_name, 'file_path', file_path, 'remarks', remarks, 'created_at', created_at) ORDER BY created_at DESC) AS attachments
                    FROM det_equipment_attachment
                    WHERE equipment_id = e.equipment_id AND status = TRUE
                 ) att ON TRUE
                 LEFT JOIN LATERAL (
                    SELECT a.event_equipment_assignment_id, a.assignment_status, a.assigned_at, a.returned_at, ev.event_id, ev.event_name, c.customer_name, s.tentative_date, (s.tentative_date + COALESCE(s.end_time, TIME '23:59:59')) AS expected_available_datetime
                    FROM det_event_equipment_assignment a
                    JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id
                    JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
                    JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                    JOIN hdr_event ev ON ev.event_id = s.event_id
                    JOIN mst_customer c ON c.customer_id = ev.customer_id
                    WHERE a.equipment_id = e.equipment_id AND a.status = TRUE AND a.assignment_status = 'Assigned'
                    ORDER BY a.assigned_at DESC
                    LIMIT 1
                 ) active ON TRUE
                 ${where}
                 ORDER BY e.created_at DESC
                 LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
                [...values, limit, (page - 1) * limit]
            );
            const allTotal = await query(
                `SELECT COUNT(*)::int AS total
                 FROM mst_equipment`
            );
            return res.status(200).json({ status: true, message: "Equipment inventory fetched successfully", data: rows, pagination: { allTotal: allTotal.rows[0].total, total, page, limit, total_pages: Math.ceil(total / limit), has_next_page: page * limit < total, has_previous_page: page > 1 } });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch equipment inventory" });
        }
    },

    async getEquipmentLifecycle(req, res) {
        try {
            const { equipment_id } = req.params;
            const equipmentResult = await query(
                `SELECT e.equipment_id, e.equipment_name, e.category, e.brand, e.model, e.serial_no, e.barcode_value, e.ownership_type, e.vendor_name, e.vendor_email, e.vendor_mobileno, e.price_per_day, e.total_quantity, e.status, COALESCE(s.total_qty, 0) AS total_qty, COALESCE(s.available_qty, 0) AS available_qty, COALESCE(s.in_use_qty, 0) AS in_use_qty, COALESCE(s.maintenance_qty, 0) AS maintenance_qty
                 FROM mst_equipment e
                 LEFT JOIN trn_equipment_stock s ON s.equipment_id = e.equipment_id
                 WHERE e.equipment_id = $1`,
                [equipment_id]
            );
            if (!equipmentResult.rows.length) {
                return res.status(404).json({ status: false, message: "Equipment not found" });
            }

            const assignmentResult = await query(
                `SELECT a.event_equipment_assignment_id, a.equipment_id, a.qty, a.assignment_status, a.assigned_at, a.returned_at, a.assigned_by, CONCAT_WS(' ', assigned_by.first_name, assigned_by.last_name) AS assigned_by_name, ta.event_team_assignment_id, ta.user_id, CONCAT_WS(' ', assigned_user.first_name, assigned_user.last_name) AS assigned_user_name, assigned_user.phone_number AS assigned_user_phone, team.event_team_id, team.team_name, team.departure_time, team.event_time, s.event_schedule_id, s.tentative_date, s.venue, s.city, s.shift, s.start_time, s.end_time, (s.tentative_date + COALESCE(s.end_time, TIME '23:59:59')) AS expected_return_datetime, ev.event_id, ev.event_name, ev.category, ev.event_type, ev.occasion, ev.event_status, c.customer_id, c.customer_name, c.phone_number AS customer_phone, c.email AS customer_email, CASE WHEN a.assignment_status = 'Returned' OR a.returned_at IS NOT NULL THEN 'returned' WHEN (s.tentative_date + COALESCE(s.end_time, TIME '23:59:59')) < NOW() THEN 'overdue' ELSE 'assigned' END AS lifecycle_status, COALESCE(punches.punch_history, '[]'::json) AS punch_history
                 FROM det_event_equipment_assignment a
                 JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id
                 JOIN user_details assigned_user ON assigned_user.id = ta.user_id
                 JOIN hdr_event_team team ON team.event_team_id = ta.event_team_id
                 JOIN det_event_schedule s ON s.event_schedule_id = team.event_schedule_id
                 JOIN hdr_event ev ON ev.event_id = s.event_id
                 JOIN mst_customer c ON c.customer_id = ev.customer_id
                 LEFT JOIN user_details assigned_by ON assigned_by.id = a.assigned_by
                 LEFT JOIN LATERAL (
                    SELECT json_agg(json_build_object('event_equipment_tracking_id', tr.event_equipment_tracking_id, 'punch_type', tr.punch_type, 'punched_by', tr.punched_by, 'punched_by_name', CONCAT_WS(' ', punch_user.first_name, punch_user.last_name), 'punched_at', tr.punched_at, 'latitude', tr.latitude, 'longitude', tr.longitude, 'geo_location', tr.geo_location) ORDER BY tr.punched_at) AS punch_history
                    FROM det_event_equipment_tracking tr
                    LEFT JOIN user_details punch_user ON punch_user.id = tr.punched_by
                    WHERE tr.event_equipment_assignment_id = a.event_equipment_assignment_id AND tr.status = TRUE
                 ) punches ON TRUE
                 WHERE a.equipment_id = $1 AND a.status = TRUE AND a.assigned_at <= NOW()
                 ORDER BY a.assigned_at DESC, s.tentative_date DESC`,
                [equipment_id]
            );
            const logResult = await query(
                `SELECT l.equipment_log_id, l.equipment_id, l.event_id, ev.event_name, c.customer_name, l.action_type, l.qty, l.remarks, l.created_by, CONCAT_WS(' ', u.first_name, u.last_name) AS created_by_name, l.created_at
                 FROM trn_equipment_log l
                 LEFT JOIN hdr_event ev ON ev.event_id = l.event_id
                 LEFT JOIN mst_customer c ON c.customer_id = ev.customer_id
                 LEFT JOIN user_details u ON u.id = l.created_by
                 WHERE l.equipment_id = $1
                 ORDER BY l.created_at DESC`,
                [equipment_id]
            );
            const currentAssignment = assignmentResult.rows.find((item) => item.lifecycle_status === "assigned" || item.lifecycle_status === "overdue") || null;

            return res.status(200).json({ status: true, message: "Equipment lifecycle fetched successfully", data: { equipment: equipmentResult.rows[0], current_assignment: currentAssignment, assignments: assignmentResult.rows, logs: logResult.rows } });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch equipment lifecycle" });
        }
    },

    async getEquipmentDashboard(req, res) {
        try {
            const { start_date, end_date } = req.query;
            const dateConditions = [];
            const values = [];
            if (start_date) { values.push(start_date); dateConditions.push(`s.tentative_date >= $${values.length}`); }
            if (end_date) { values.push(end_date); dateConditions.push(`s.tentative_date <= $${values.length}`); }
            const dateWhere = dateConditions.length ? `AND ${dateConditions.join(" AND ")}` : "";
            const { rows: summaryRows } = await query(
                `SELECT COUNT(*)::int AS total_equipment_types, COALESCE(SUM(s.total_qty), 0)::bigint AS total_quantity, COALESCE(SUM(s.available_qty), 0)::bigint AS available, COALESCE(SUM(s.in_use_qty), 0)::bigint AS in_use, COALESCE(SUM(s.maintenance_qty), 0)::bigint AS maintenance, COUNT(*) FILTER (WHERE e.ownership_type = 'Rental')::int AS rental, COUNT(*) FILTER (WHERE e.ownership_type = 'Owned')::int AS owned
                 FROM mst_equipment e
                 LEFT JOIN trn_equipment_stock s ON s.equipment_id = e.equipment_id
                 WHERE e.status = TRUE`
            );
            const { rows: usageRows } = await query(
                `SELECT ev.event_id, ev.event_name, s.tentative_date, COUNT(DISTINCT a.event_equipment_assignment_id)::int AS equipment_count, COALESCE(SUM(a.qty), 0)::bigint AS equipment_quantity, MIN(a.assigned_at) AS out_time, (s.tentative_date + COALESCE(MAX(s.end_time), TIME '23:59:59')) AS expected_return
                 FROM det_event_equipment_assignment a
                 JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id
                 JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
                 JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                 JOIN hdr_event ev ON ev.event_id = s.event_id
                 WHERE a.status = TRUE ${dateWhere || "AND s.tentative_date = CURRENT_DATE"}
                 GROUP BY ev.event_id, s.tentative_date
                 ORDER BY out_time DESC`,
                values
            );
            const { rows: categoryRows } = await query(
                `SELECT e.category, COUNT(*)::int AS equipment_types, COALESCE(SUM(s.total_qty), 0)::bigint AS total_quantity, COALESCE(SUM(s.available_qty), 0)::bigint AS available, COALESCE(SUM(s.in_use_qty), 0)::bigint AS in_use, COALESCE(SUM(s.maintenance_qty), 0)::bigint AS maintenance
                 FROM mst_equipment e
                 LEFT JOIN trn_equipment_stock s ON s.equipment_id = e.equipment_id
                 WHERE e.status = TRUE
                 GROUP BY e.category
                 ORDER BY e.category`
            );
            const overdue = await query(
                `SELECT COUNT(*)::int AS overdue
                 FROM det_event_equipment_assignment a
                 JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id
                 JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
                 JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                 WHERE a.status = TRUE AND a.assignment_status = 'Assigned' AND a.returned_at IS NULL AND (s.tentative_date + COALESCE(s.end_time, TIME '23:59:59')) < NOW()`
            );
            return res.status(200).json({ status: true, message: "Inventory dashboard fetched successfully", data: { summary: summaryRows[0], overdue: overdue.rows[0].overdue, category_wise: categoryRows, usage: usageRows } });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch inventory dashboard" });
        }
    },

    async getAllEquipmentDropdown(req, res) {
        try {
            const { rows } = await query(
                `SELECT equipment_id, equipment_name, serial_no, barcode_value
                 FROM mst_equipment
                 ORDER BY equipment_name ASC`
            );

            return res.status(200).json({
                status: true,
                message: "Equipment dropdown data fetched successfully",
                data: rows
            });

        } catch (error) {
            console.error("getAllEquipmentDropdown error:", error);

            return res.status(500).json({
                status: false,
                message: "Something went wrong"
            });
        }
    },

    async updateEquipment(req, res) {
        let client;
        try {
            const { equipment_id } = req.params;
            const data = req.body;
            const files = Array.isArray(req.files) ? req.files : [];
            client = await pool.connect();
            await client.query("BEGIN");
            const existing = await client.query(
                `SELECT equipment_id, ownership_type, vendor_name, total_quantity
                 FROM mst_equipment
                 WHERE equipment_id = $1
                 FOR UPDATE`,
                [equipment_id]
            );
            if (!existing.rows.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Equipment not found" });
            }
            let stock = await client.query(
                `SELECT total_qty, available_qty, in_use_qty, maintenance_qty
                 FROM trn_equipment_stock
                 WHERE equipment_id = $1
                 FOR UPDATE`,
                [equipment_id]
            );
            if (!stock.rows.length) {
                stock = await client.query(
                    `INSERT INTO trn_equipment_stock (equipment_id, total_qty, available_qty, in_use_qty, maintenance_qty)
                     VALUES ($1, $2, $2, 0, 0)
                     RETURNING total_qty, available_qty, in_use_qty, maintenance_qty`,
                    [equipment_id, existing.rows[0].total_quantity]
                );
            }
            const current = { ...existing.rows[0], ...stock.rows[0] };
            const finalOwnership = data.ownership_type ?? current.ownership_type;
            const finalVendor = data.vendor_name ?? current.vendor_name;
            if (finalOwnership === "Rental" && !finalVendor) {
                await client.query("ROLLBACK");
                return res.status(400).json({ status: false, message: "Vendor name is required for rental equipment" });
            }
            const unavailableQuantity = Number(current.in_use_qty) + Number(current.maintenance_qty);
            if (data.total_quantity !== undefined && Number(data.total_quantity) < unavailableQuantity) {
                await client.query("ROLLBACK");
                return res.status(400).json({ status: false, message: "Total quantity cannot be less than in-use and maintenance quantities" });
            }
            const { rows } = await client.query(
                `UPDATE mst_equipment
                 SET equipment_name = COALESCE($1, equipment_name), category = COALESCE($2, category), brand = COALESCE($3, brand), model = COALESCE($4, model), serial_no = COALESCE($5, serial_no), ownership_type = COALESCE($6, ownership_type), vendor_name = COALESCE($7, vendor_name), vendor_email = COALESCE($8, vendor_email), vendor_mobileno = COALESCE($9, vendor_mobileno), price_per_day = COALESCE($10, price_per_day), total_quantity = COALESCE($11, total_quantity), description = COALESCE($12, description), status = COALESCE($13, status), updated_by = $14, updated_at = NOW()
                 WHERE equipment_id = $15
                 RETURNING equipment_id, equipment_name, category, brand, model, serial_no, barcode_value, ownership_type, vendor_name, vendor_email, vendor_mobileno, price_per_day, total_quantity, description, status, updated_by, updated_at`,
                [data.equipment_name ?? null, data.category ?? null, data.brand ?? null, data.model ?? null, data.serial_no ?? null, data.ownership_type ?? null, data.vendor_name ?? null, data.vendor_email ?? null, data.vendor_mobileno ?? null, data.price_per_day ?? null, data.total_quantity ?? null, data.description ?? null, data.status ?? null, actorId(req), equipment_id]
            );
            await insertEquipmentAttachments(client, equipment_id, files, actorId(req));
            if (data.total_quantity !== undefined) {
                const difference = Number(data.total_quantity) - Number(current.total_qty);
                await client.query(
                    `UPDATE trn_equipment_stock
                     SET total_qty = $1, available_qty = available_qty + $2, updated_at = NOW()
                     WHERE equipment_id = $3`,
                    [data.total_quantity, difference, equipment_id]
                );
                if (difference > 0) {
                     await client.query(`INSERT INTO trn_equipment_log (equipment_id, action_type, qty, remarks, created_by) VALUES ($1,'Added',$2,$3,$4)`, [equipment_id, difference, "Inventory quantity increased", actorId(req)]);
                }
            }
            await client.query("COMMIT");
            return res.status(200).json({ status: true, message: "Equipment updated successfully", data: { ...rows[0], attachments_uploaded: files.length } });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            if (error.code === "23505") {
                return res.status(400).json({ status: false, message: "Equipment serial number already exists" });
            }
            return res.status(500).json({ status: false, message: "Unable to update equipment" });
        } finally {
            if (client) client.release();
        }
    },

    async downloadEquipmentBarcode(req, res) {
        try {
            const { equipment_id } = req.params;
            let { rows } = await query(
                `SELECT equipment_id, equipment_name, category, brand, model, serial_no, barcode_value
                 FROM mst_equipment
                 WHERE equipment_id = $1 AND status = TRUE`,
                [equipment_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Equipment not found" });
            }

            let equipment = rows[0];
            if (!equipment.barcode_value) {
                const barcodeValue = generateEquipmentBarcode(equipment.equipment_id);
                const updated = await query(
                    `UPDATE mst_equipment
                     SET barcode_value = $1
                     WHERE equipment_id = $2
                     RETURNING equipment_id, equipment_name, category, brand, model, serial_no, barcode_value`,
                    [barcodeValue, equipment.equipment_id]
                );
                equipment = updated.rows[0];
            }

            const doc = new PDFDocument({ margin: 40, size: "A4" });
            const chunks = [];
            doc.on("data", (chunk) => chunks.push(chunk));
            doc.on("end", () => {
                const buffer = Buffer.concat(chunks);
                res.setHeader("Content-Type", "application/pdf");
                res.setHeader("Content-Disposition", `attachment; filename=Equipment_Barcode_${equipment.equipment_id}.pdf`);
                return res.send(buffer);
            });

            doc.rect(40, 35, 515, 38).fill("#1F4E78");
            doc.fillColor("#FFFFFF").fontSize(17).text("Equipment Barcode", 40, 47, { width: 515, align: "center" });
            doc.fillColor("#172033").fontSize(14).text(equipment.equipment_name, 40, 105, { width: 515, align: "center" });
            doc.fontSize(10).text(`Equipment ID: ${equipment.equipment_id}`, 40, 137, { width: 515, align: "center" });
            doc.text(`Category: ${equipment.category || "-"}    |    Brand: ${equipment.brand || "-"}    |    Model: ${equipment.model || "-"}`, 40, 154, { width: 515, align: "center" });
            doc.text(`Serial No: ${equipment.serial_no || "-"}`, 40, 171, { width: 515, align: "center" });
            drawCode39Barcode(doc, equipment.barcode_value, 78, 220, { narrow: 1.65, height: 85 });
            doc.fillColor("#172033").fontSize(13).text(equipment.barcode_value, 40, 320, { width: 515, align: "center" });
            doc.fontSize(9).fillColor("#5B677A").text("Scan this barcode to identify equipment during assignment, tracking, and inventory checks.", 40, 355, { width: 515, align: "center" });
            doc.end();
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Failed to download equipment barcode" });
        }
    },

    async downloadInventoryExcel(req, res) {
        try {
            const { rows } = await query(
                `SELECT e.equipment_id, e.equipment_name, e.category, e.brand, e.model, e.serial_no, e.barcode_value, e.ownership_type, e.vendor_name, e.vendor_email, e.vendor_mobileno, e.price_per_day, e.total_quantity, e.description, e.status, e.created_at, e.updated_at, COALESCE(s.total_qty, 0) AS total_qty, COALESCE(s.available_qty, 0) AS available_qty, COALESCE(s.in_use_qty, 0) AS in_use_qty, COALESCE(s.maintenance_qty, 0) AS maintenance_qty
                 FROM mst_equipment e
                 LEFT JOIN trn_equipment_stock s ON s.equipment_id = e.equipment_id
                 ORDER BY e.created_at DESC`
            );
            const headers = ["Equipment ID", "Equipment Name", "Category", "Brand", "Model", "Serial No", "Barcode", "Ownership Type", "Vendor Name", "Vendor Email", "Vendor Mobile No", "Price Per Day", "Total Quantity", "Available Qty", "In Use Qty", "Maintenance Qty", "Inventory Status", "Active", "Description", "Created At", "Updated At"];
            const dataRows = rows.map((item) => [
                item.equipment_id, item.equipment_name, item.category || "", item.brand || "", item.model || "", item.serial_no || "", item.barcode_value || "", item.ownership_type || "", item.vendor_name || "", item.vendor_email || "", item.vendor_mobileno || "", Number(item.price_per_day || 0), Number(item.total_quantity || 0), Number(item.available_qty || 0), Number(item.in_use_qty || 0), Number(item.maintenance_qty || 0), Number(item.available_qty || 0) > 0 ? "Available" : Number(item.in_use_qty || 0) > 0 ? "In Use" : "Maintenance", item.status ? "Yes" : "No", item.description || "", formatExcelDate(item.created_at), formatExcelDate(item.updated_at)
            ]);
            const worksheet = XLSX.utils.aoa_to_sheet([["Inventory Report"], [`Generated At: ${formatExcelDate(new Date())}`], [], headers, ...dataRows]);
            worksheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } }];
            worksheet["!freeze"] = { xSplit: 0, ySplit: 4 };
            worksheet["!cols"] = headers.map((header, index) => ({ wch: Math.max(header.length + 2, [1, 18, 16, 14, 14, 18, 18, 16, 22, 28, 18, 14, 14, 14, 12, 16, 18, 10, 32, 22, 22][index] || 14) }));
            worksheet["A1"].s = { font: { bold: true, sz: 18, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F4E78" } }, alignment: { horizontal: "center", vertical: "center" } };
            worksheet["A2"].s = { font: { italic: true, color: { rgb: "5B677A" } }, fill: { fgColor: { rgb: "EAF2F8" } }, alignment: { horizontal: "center" } };
            for (let column = 0; column < headers.length; column++) {
                const cell = worksheet[XLSX.utils.encode_cell({ r: 3, c: column })];
                if (cell) cell.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "305496" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: { top: { style: "thin", color: { rgb: "B7C9D6" } }, bottom: { style: "thin", color: { rgb: "B7C9D6" } }, left: { style: "thin", color: { rgb: "B7C9D6" } }, right: { style: "thin", color: { rgb: "B7C9D6" } } } };
            }
            for (let row = 4; row < dataRows.length + 4; row++) {
                const fillColor = row % 2 === 0 ? "FFFFFF" : "F6F9FC";
                for (let column = 0; column < headers.length; column++) {
                    const cell = worksheet[XLSX.utils.encode_cell({ r: row, c: column })];
                    if (cell) cell.s = { fill: { fgColor: { rgb: fillColor } }, alignment: { vertical: "top", wrapText: true }, border: { bottom: { style: "thin", color: { rgb: "E1E7EF" } } } };
                }
            }
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Inventory");
            const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx", cellStyles: true });
            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", "attachment; filename=Inventory_Report.xlsx");
            return res.send(buffer);
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Failed to download inventory" });
        }
    },

};

export default INVENTORY;
