import XLSX from "xlsx-js-style";
import query, { pool } from "../../../util/db.js";
import { E164_REGEX } from "../../../util/phoneValidation.js";
import { notifyCustomersCreated } from "../../notification/notification.service.js";

const formatDate = (value) => value ? new Date(value).toISOString().slice(0, 10) : "";

// Roles allowed to delete customers (compared in lowercase with the logged-in user's role name)
const CUSTOMER_DELETE_ROLES = new Set(["admin", "director", "md", "managing director"]);
const canDeleteCustomer = (req) => CUSTOMER_DELETE_ROLES.has(String(req.user?.role_name || "").trim().toLowerCase());
const formatDateTime = (value) => value ? new Date(value).toISOString().slice(0, 19).replace("T", " ") : "";
const normalizeJsonArray = (value) => {
    if (Array.isArray(value)) return value;
    if (!value) return [];
    if (typeof value === "string") {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

const formatAddresses = (addresses) => normalizeJsonArray(addresses)
    .map((item) => [item.address, item.address_type, item.city, item.state, item.pincode].filter(Boolean).join(", "))
    .filter(Boolean)
    .join(" | ");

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
const cleanTitle = (value) => {
    const cleaned = cleanString(value);
    return cleaned ? cleaned.replace(/-/g, "").replace(/\s+/g, " ").trim() || null : null;
};
const parseNumber = (value) => {
    if (value === undefined || value === null || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
};
const parseInteger = (value) => {
    const parsed = parseNumber(value);
    return Number.isInteger(parsed) ? parsed : null;
};
const formatDateForDb = (year, month, day) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const parseYear = (value) => {
    const year = Number(value);
    if (year < 100) return year <= 49 ? 2000 + year : 1900 + year;
    return year;
};
const excelDateToDbDate = (value) => {
    if (!value) return null;
    if (value instanceof Date) return formatDateForDb(value.getFullYear(), value.getMonth() + 1, value.getDate());
    if (typeof value === "number") {
        const parsed = XLSX.SSF.parse_date_code(value);
        if (parsed) return formatDateForDb(parsed.y, parsed.m, parsed.d);
    }

    const cleanedValue = cleanString(value);
    if (!cleanedValue) return null;
    const monthMap = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
    const dateWithMonthName = cleanedValue.match(/^(\d{1,2})(?:st|nd|rd|th)?[-\s,/]+([A-Za-z]{3,})(?:[-\s,/]+(\d{2,4}))?$/i);
    if (dateWithMonthName) {
        const [, day, monthName, year] = dateWithMonthName;
        const month = monthMap[monthName.toLowerCase()] || monthMap[monthName.slice(0, 3).toLowerCase()];
        if (month) return formatDateForDb(year ? parseYear(year) : new Date().getFullYear(), month, day);
    }
    const numericDate = cleanedValue.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
    if (numericDate) {
        const [, day, month, year] = numericDate;
        return formatDateForDb(parseYear(year), month, day);
    }
    const isoDate = cleanedValue.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoDate) {
        const [, year, month, day] = isoDate;
        return formatDateForDb(year, month, day);
    }
    return cleanedValue;
};
const normalizeBulkCustomerRow = (row) => {
    const normalized = {};
    for (const [header, value] of Object.entries(row)) {
        normalized[normalizeHeader(header)] = value;
    }

    const customer = {
        title: cleanTitle(normalized.title),
        customer_name: cleanString(normalized.customer_name || normalized.name || normalized.client_name),
        company_name: cleanString(normalized.company_name || normalized.company || normalized.organization_name || normalized.organisation_name),
        phone_number: cleanPhoneNumber(normalized.phone_number || normalized.mobile_number || normalized.mobile || normalized.contact_number || normalized.contact_no),
        email: cleanString(normalized.email || normalized.email_id),
        designation: cleanString(normalized.designation),
        dob: excelDateToDbDate(normalized.dob || normalized.date_of_birth),
        age: parseInteger(normalized.age),
        anniversary: excelDateToDbDate(normalized.anniversary || normalized.anniversary_date),
        ea_contact_name: cleanString(normalized.ea_contact_name || normalized.emergency_contact_name),
        ea_contact_phone: cleanPhoneNumber(normalized.ea_contact_phone || normalized.emergency_contact_phone),
        address: cleanString(normalized.address || normalized.customer_address),
        address_type: cleanString(normalized.address_type),
        city: cleanString(normalized.city),
        state: cleanString(normalized.state),
        pincode: cleanString(normalized.pincode || normalized.pin_code)
    };

    const family = {
        name: cleanString(normalized.family_member_name || normalized.family_name || normalized.member_name || normalized.family_member || normalized.relative_name),
        blood_relation: cleanString(normalized.family_relation || normalized.blood_relation || normalized.relation || normalized.relationship),
        dob: excelDateToDbDate(normalized.family_dob || normalized.family_member_dob || normalized.member_dob),
        phone_number: cleanPhoneNumber(normalized.family_phone_number || normalized.family_mobile || normalized.member_phone_number || normalized.member_mobile)
    };

    const hasCustomerData = Boolean(customer.customer_name || customer.company_name || customer.phone_number || customer.email);
    const hasAddressData = Boolean(customer.address || customer.address_type || customer.city || customer.state || customer.pincode);
    const hasFamilyData = Boolean(family.name || family.blood_relation || family.dob || family.phone_number);

    return { customer, family, hasCustomerData, hasAddressData, hasFamilyData };
};
const customerAddressPayload = (customer) => {
    if (!customer.address && !customer.address_type && !customer.city && !customer.state && !customer.pincode) return [];
    return [{
        address: customer.address || null,
        address_type: customer.address_type || "Primary",
        city: customer.city || null,
        state: customer.state || null,
        pincode: customer.pincode || null
    }];
};
const cleanFamilyPayload = (family) => {
    const payload = {};
    if (family.name) payload.name = family.name;
    if (family.blood_relation) payload.blood_relation = family.blood_relation;
    if (family.dob) payload.dob = family.dob;
    if (family.phone_number) payload.phone_number = family.phone_number;
    return Object.keys(payload).length ? payload : null;
};
const validateBulkCustomer = (customer) => {
    if (!customer.customer_name) return "Customer name is required";
    if (!customer.phone_number) return "Customer phone number is required";
    if (!E164_REGEX.test(String(customer.phone_number))) return "Customer phone number must include the country code in international format, e.g. +919876543210";
    if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) return "Please enter a valid customer email";
    if (customer.ea_contact_phone && !E164_REGEX.test(String(customer.ea_contact_phone))) return "EA contact phone must include the country code in international format, e.g. +919876543210";
    return null;
};

const CUSTOMER = {
    async createCustomer(req, res) {
        try {
            const { title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses = [], family_details = [] } = req.body;
            const created_by = req.user?.id || null;
            const cleanPhone = cleanPhoneNumber(phone_number);
            const cleanEaPhone = cleanPhoneNumber(ea_contact_phone);

            const { rows: existingPhone } = await query(
                `SELECT customer_id
                 FROM mst_customer
                 WHERE phone_number = $1 AND status = true`,
                [cleanPhone]
            );

            if (existingPhone.length) {
                return res.status(400).json({
                    status: false,
                    message: "Customer with this phone number already exists"
                });
            }

            if (email) {
                const { rows: existingEmail } = await query(
                    `SELECT customer_id
                     FROM mst_customer
                     WHERE email = $1 AND status = true`,
                    [email]
                );

                if (existingEmail.length) {
                    return res.status(400).json({
                        status: false,
                        message: "Customer with this email already exists"
                    });
                }
            }

            const { rows } = await query(
                `INSERT INTO mst_customer (title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses, family_details, created_by)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14)
                 RETURNING customer_id, title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses, family_details, status, created_by, created_at, updated_by, updated_at`,
                [cleanTitle(title), customer_name, company_name || null, cleanPhone, email || null, designation || null, dob || null, age || null, anniversary || null, ea_contact_name || null, cleanEaPhone, JSON.stringify(addresses), JSON.stringify(family_details), created_by]
            );

            notifyCustomersCreated({ customerIds: [rows[0].customer_id] });

            return res.status(201).json({
                status: true,
                message: "Customer created successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to create customer"
            });
        }
    },

    async bulkUploadCustomers(req, res) {
        const file = req.file || req.files?.excel?.[0] || req.files?.file?.[0] || req.files?.[0];

        if (!file) {
            return res.status(400).json({
                status: false,
                message: "Excel file is required"
            });
        }

        if (!file.buffer) {
            return res.status(400).json({
                status: false,
                message: "Excel file must be uploaded from form-data"
            });
        }

        const client = await pool.connect();

        try {
            const workbook = XLSX.read(file.buffer, { type: "buffer", cellDates: true });
            const sheetName = workbook.SheetNames[0];

            if (!sheetName) {
                return res.status(400).json({
                    status: false,
                    message: "Excel file does not contain any sheets"
                });
            }

            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: null, raw: true });

            if (!rows.length) {
                return res.status(400).json({
                    status: false,
                    message: "Excel file does not contain customer data"
                });
            }

            const created_by = req.user?.id || null;
            const customerGroups = [];
            const failedRows = [];
            let currentGroup = null;

            for (let index = 0; index < rows.length; index++) {
                const rowNumber = index + 2;
                const parsed = normalizeBulkCustomerRow(rows[index]);

                if (!parsed.hasCustomerData && !parsed.hasAddressData && !parsed.hasFamilyData) {
                    continue;
                }

                if (parsed.hasCustomerData) {
                    const validationError = validateBulkCustomer(parsed.customer);
                    if (validationError) {
                        failedRows.push({ row: rowNumber, message: validationError, parsed_data: parsed.customer });
                        currentGroup = null;
                        continue;
                    }

                    currentGroup = {
                        row: rowNumber,
                        customer: parsed.customer,
                        addresses: customerAddressPayload(parsed.customer),
                        family_details: []
                    };
                    customerGroups.push(currentGroup);
                } else if (!currentGroup) {
                    failedRows.push({
                        row: rowNumber,
                        message: "Customer detail row found before any customer row",
                        parsed_data: {
                            customer: parsed.customer,
                            family: parsed.family
                        }
                    });
                    continue;
                }

                const addressPayload = customerAddressPayload(parsed.customer);
                if (!parsed.hasCustomerData && addressPayload.length && currentGroup) {
                    currentGroup.addresses.push(...addressPayload);
                }

                const familyPayload = cleanFamilyPayload(parsed.family);
                if (familyPayload && currentGroup) {
                    currentGroup.family_details.push(familyPayload);
                }
            }

            const insertedCustomers = [];
            const updatedCustomers = [];
            const uploadedPhones = new Set();

            for (const group of customerGroups) {
                const phoneKey = String(group.customer.phone_number);

                if (uploadedPhones.has(phoneKey)) {
                    failedRows.push({
                        row: group.row,
                        message: "Duplicate customer phone number in uploaded Excel",
                        parsed_data: group.customer
                    });
                    continue;
                }

                uploadedPhones.add(phoneKey);
                await client.query("BEGIN");

                try {
                    const { rows: existingRows } = await client.query(
                        `SELECT customer_id, addresses, family_details
                         FROM mst_customer
                         WHERE phone_number = $1 AND status = true
                         LIMIT 1`,
                        [group.customer.phone_number]
                    );

                    if (existingRows.length) {
                        const existingAddresses = normalizeJsonArray(existingRows[0].addresses);
                        const existingFamily = normalizeJsonArray(existingRows[0].family_details);
                        const { rows: updatedRows } = await client.query(
                            `UPDATE mst_customer
                             SET company_name = COALESCE(company_name, $1), addresses = $2::jsonb, family_details = $3::jsonb, updated_by = $4, updated_at = NOW()
                             WHERE customer_id = $5
                             RETURNING customer_id, customer_name, company_name, phone_number, email, addresses, family_details`,
                            [group.customer.company_name || null, JSON.stringify([...existingAddresses, ...group.addresses]), JSON.stringify([...existingFamily, ...group.family_details]), created_by, existingRows[0].customer_id]
                        );
                        await client.query("COMMIT");
                        updatedCustomers.push(updatedRows[0]);
                        continue;
                    }

                    const { rows: insertedRows } = await client.query(
                        `INSERT INTO mst_customer (title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses, family_details, created_by)
                         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14)
                         RETURNING customer_id, title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses, family_details, status, created_by, created_at`,
                        [group.customer.title || null, group.customer.customer_name, group.customer.company_name || null, group.customer.phone_number, group.customer.email || null, group.customer.designation || null, group.customer.dob || null, group.customer.age ?? null, group.customer.anniversary || null, group.customer.ea_contact_name || null, group.customer.ea_contact_phone || null, JSON.stringify(group.addresses), JSON.stringify(group.family_details), created_by]
                    );

                    await client.query("COMMIT");
                    insertedCustomers.push(insertedRows[0]);
                } catch (error) {
                    await client.query("ROLLBACK");
                    failedRows.push({
                        row: group.row,
                        message: error.message || "Unable to insert customer",
                        parsed_data: group.customer
                    });
                }
            }

            notifyCustomersCreated({ customerIds: insertedCustomers.map((customer) => customer.customer_id) });

            return res.status(200).json({
                status: true,
                message: "Bulk customer upload processed",
                data: {
                    total_rows: rows.length,
                    customer_rows: customerGroups.length,
                    inserted_count: insertedCustomers.length,
                    updated_count: updatedCustomers.length,
                    failed_count: failedRows.length,
                    inserted_customers: insertedCustomers,
                    updated_customers: updatedCustomers,
                    failed_rows: failedRows
                }
            });
        } catch (error) {
            console.error("Bulk Customer Upload Error:", error);

            return res.status(500).json({
                status: false,
                message: "Something went wrong"
            });
        } finally {
            client.release();
        }
    },

    async getCustomerList(req, res) {
        try {
            const { start_date, end_date, location, search, page = 1, limit = 10 } = req.body;
            const currentPage = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
            const perPage = parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
            const offset = (currentPage - 1) * perPage;

            const conditions = ["c.status = true"];
            const values = [];
            let index = 1;

            if (start_date && end_date) {
                conditions.push(`c.created_at::date BETWEEN $${index} AND $${index + 1}`);
                values.push(start_date, end_date);
                index += 2;
            }

            if (location) {
                conditions.push(`c.addresses::text ILIKE $${index}`);
                values.push(`%${location}%`);
                index++;
            }

            if (search) {
                conditions.push(`(c.customer_name ILIKE $${index} OR c.company_name ILIKE $${index} OR c.phone_number::text ILIKE $${index} OR c.email ILIKE $${index} OR c.addresses::text ILIKE $${index})`);
                values.push(`%${search}%`);
                index++;
            }

            const whereClause = `WHERE ${conditions.join(" AND ")}`;

            const { rows: countRows } = await query(
                `SELECT COUNT(*) AS total
                 FROM mst_customer c
                 ${whereClause}`,
                values
            );

            const total = parseInt(countRows[0]?.total || 0, 10);

            const { rows: countRowsTotal } = await query(
                `SELECT COUNT(*) AS total
                 FROM mst_customer`
            );

            const allTotal = parseInt(countRowsTotal[0]?.total || 0, 10);

            const { rows: customers } = await query(
                `SELECT c.customer_id, c.customer_name, c.company_name, c.phone_number, c.email, c.designation, c.addresses, TO_CHAR(c.created_at, 'YYYY-MM-DD') AS created_at
                 FROM mst_customer c
                 ${whereClause}
                 ORDER BY c.customer_id DESC
                 LIMIT $${index} OFFSET $${index + 1}`,
                [...values, perPage, offset]
            );

            const { rows: kpis } = await query(
                `SELECT COUNT(*) FILTER (WHERE status = true) AS total_customers, COUNT(*) FILTER (WHERE status = true) AS active_customers, COUNT(*) FILTER (WHERE created_at >= date_trunc('month', CURRENT_DATE) AND status = true) AS new_this_month, COALESCE((SELECT SUM(CASE WHEN p.payment_type = 'Refund' THEN -p.amount ELSE p.amount END) FROM trn_event_payment p JOIN hdr_event e ON e.event_id = p.event_id JOIN mst_customer customer ON customer.customer_id = e.customer_id WHERE p.status = true AND e.status = true AND customer.status = true), 0) AS total_revenue
                 FROM mst_customer`
            );

            return res.status(200).json({
                status: true,
                data: customers,
                kpis: kpis[0],
                pagination: {
                    allTotal,
                    total,
                    page: currentPage,
                    limit: perPage,
                    total_pages: Math.ceil(total / perPage),
                    has_next_page: currentPage < Math.ceil(total / perPage),
                    has_previous_page: currentPage > 1
                }
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to get customers"
            });
        }
    },

    async downloadCustomerExcel(req, res) {
        try {
            const { start_date, end_date } = req.body;
            const conditions = ["c.status = true"];
            const values = [];
            let index = 1;

            if (start_date && end_date) {
                conditions.push(`c.created_at::date BETWEEN $${index} AND $${index + 1}`);
                values.push(start_date, end_date);
                index += 2;
            }

            const { rows } = await query(
                `SELECT c.customer_id, c.title, c.customer_name, c.company_name, c.phone_number, c.email, c.designation, c.dob, c.age, c.anniversary, c.ea_contact_name, c.ea_contact_phone, c.addresses, c.family_details, c.status, c.created_at, c.updated_at
                 FROM mst_customer c
                 WHERE ${conditions.join(" AND ")}
                 ORDER BY c.customer_id DESC`,
                values
            );

            const excelRows = [];
            for (const customer of rows) {
                const familyDetails = normalizeJsonArray(customer.family_details);
                const familyRows = familyDetails.length ? familyDetails : [{}];
                for (const family of familyRows) {
                    excelRows.push({
                        "Customer ID": customer.customer_id,
                        "Title": customer.title || "",
                        "Customer Name": customer.customer_name || "",
                        "Company Name": customer.company_name || "",
                        "Phone Number": customer.phone_number || "",
                        "Email": customer.email || "",
                        "Designation": customer.designation || "",
                        "DOB": formatDate(customer.dob),
                        "Age": customer.age ?? "",
                        "Anniversary": formatDate(customer.anniversary),
                        "EA Contact Name": customer.ea_contact_name || "",
                        "EA Contact Phone": customer.ea_contact_phone || "",
                        "Addresses": formatAddresses(customer.addresses),
                        "Family Member Name": family.name || "",
                        "Family Relation": family.blood_relation || "",
                        "Family DOB": formatDate(family.dob),
                        "Status": customer.status ? "Active" : "Inactive",
                        "Created At": formatDateTime(customer.created_at),
                        "Updated At": formatDateTime(customer.updated_at)
                    });
                }
            }

            const headers = ["Customer ID", "Title", "Customer Name", "Company Name", "Phone Number", "Email", "Designation", "DOB", "Age", "Anniversary", "EA Contact Name", "EA Contact Phone", "Addresses", "Family Member Name", "Family Relation", "Family DOB", "Status", "Created At", "Updated At"];
            const worksheet = XLSX.utils.json_to_sheet(excelRows, { header: headers });
            worksheet["!cols"] = headers.map((header) => ({ wch: Math.max(header.length + 4, 18) }));
            for (let column = 0; column < headers.length; column++) {
                const cellRef = XLSX.utils.encode_cell({ r: 0, c: column });
                worksheet[cellRef].s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F4E78" } }, alignment: { horizontal: "center", vertical: "center" } };
            }

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Customer Details");
            const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx", cellStyles: true });
            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", "attachment; filename=Customer_Details_Report.xlsx");
            return res.send(buffer);
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to download customer report"
            });
        }
    },

    async getCustomerListForDropdown(req, res) {
        try {
            const { rows: customers } = await query(
                `SELECT customer_id, customer_name
                 FROM mst_customer
                 WHERE status = true
                 ORDER BY customer_name ASC`
            );

            return res.status(200).json({
                status: true,
                data: customers
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to get customers"
            });
        }
    },

    async getCustomerById(req, res) {
        try {
            const { customer_id } = req.params;

            const { rows } = await query(
                `SELECT customer_id, title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses, family_details, status, created_by, created_at, updated_by, updated_at
                 FROM mst_customer
                 WHERE customer_id = $1 AND status = true`,
                [customer_id]
            );

            if (!rows.length) {
                return res.status(404).json({
                    status: false,
                    message: "Customer not found"
                });
            }

            return res.status(200).json({
                status: true,
                message: "Customer details fetched successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to get customer"
            });
        }
    },

    async updateCustomer(req, res) {
        try {
            const { customer_id } = req.params;
            const { title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses = [], family_details = [] } = req.body;
            const updated_by = req.user?.id || null;
            const cleanPhone = cleanPhoneNumber(phone_number);
            const cleanEaPhone = cleanPhoneNumber(ea_contact_phone);

            const { rows: existingCustomer } = await query(
                `SELECT customer_id
                 FROM mst_customer
                 WHERE customer_id = $1`,
                [customer_id]
            );

            if (!existingCustomer.length) {
                return res.status(404).json({
                    status: false,
                    message: "Customer not found"
                });
            }

            const { rows: existingPhone } = await query(
                `SELECT customer_id
                 FROM mst_customer
                 WHERE phone_number = $1 AND customer_id <> $2 AND status = true`,
                [cleanPhone, customer_id]
            );

            if (existingPhone.length) {
                return res.status(400).json({
                    status: false,
                    message: "Customer with this phone number already exists"
                });
            }

            if (email) {
                const { rows: existingEmail } = await query(
                    `SELECT customer_id
                     FROM mst_customer
                     WHERE email = $1 AND customer_id <> $2 AND status = true`,
                    [email, customer_id]
                );

                if (existingEmail.length) {
                    return res.status(400).json({
                        status: false,
                        message: "Customer with this email already exists"
                    });
                }
            }

            const { rows } = await query(
                `UPDATE mst_customer
                 SET title = $1, customer_name = $2, company_name = $3, phone_number = $4, email = $5, designation = $6, dob = $7, age = $8, anniversary = $9, ea_contact_name = $10, ea_contact_phone = $11, addresses = $12::jsonb, family_details = $13::jsonb, updated_by = $14, updated_at = NOW()
                 WHERE customer_id = $15
                 RETURNING customer_id, title, customer_name, company_name, phone_number, email, designation, dob, age, anniversary, ea_contact_name, ea_contact_phone, addresses, family_details, created_by, created_at, updated_by, updated_at`,
                [cleanTitle(title), customer_name, company_name || null, cleanPhone, email || null, designation || null, dob || null, age || null, anniversary || null, ea_contact_name || null, cleanEaPhone, JSON.stringify(addresses), JSON.stringify(family_details), updated_by, customer_id]
            );

            return res.status(200).json({
                status: true,
                message: "Customer updated successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to update customer"
            });
        }
    },

    // Soft delete: hides the customer everywhere (status = false); the data stays in the database.
    async deleteCustomer(req, res) {
        try {
            const customerId = Number(req.params.customer_id);

            if (!canDeleteCustomer(req)) {
                return res.status(403).json({
                    status: false,
                    message: "You do not have permission to delete customers"
                });
            }

            const { rows: existing } = await query(
                `SELECT customer_id, customer_name
                 FROM mst_customer
                 WHERE customer_id = $1 AND status = true`,
                [customerId]
            );

            if (!existing.length) {
                return res.status(404).json({
                    status: false,
                    message: "Customer not found"
                });
            }

            // Events show the customer's name, email and payments, so a customer with events cannot be deleted.
            const { rows: events } = await query(
                `SELECT COUNT(*)::int AS event_count
                 FROM hdr_event
                 WHERE customer_id = $1 AND status = true`,
                [customerId]
            );

            if (events[0].event_count > 0) {
                return res.status(400).json({
                    status: false,
                    message: `This customer has ${events[0].event_count} event(s). Delete or reassign those events first.`,
                    data: { event_count: events[0].event_count }
                });
            }

            const { rows } = await query(
                `UPDATE mst_customer
                 SET status = false, updated_by = $2, updated_at = NOW()
                 WHERE customer_id = $1 AND status = true
                 RETURNING customer_id, customer_name`,
                [customerId, req.user?.id || null]
            );

            return res.status(200).json({
                status: true,
                message: "Customer deleted successfully",
                data: rows[0]
            });
        } catch (error) {
            console.error(error);

            return res.status(500).json({
                status: false,
                message: "Unable to delete customer"
            });
        }
    }
};

export default CUSTOMER;
