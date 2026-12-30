import express from "express";
import eventController from "./event.controller.js";
import checklistController from "./checklist.controller.js";
import teamController from "./team.controller.js";
import equipmentController from "./equipment.controller.js";
import onsiteController from "./onsite.controller.js";
import postProductionController from "./postProduction.controller.js";
import eventValidation from "./event.validation.js";
import { validateRequest } from "../../util/validateRequest.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import {authenticate, optionalAuthenticate} from "../../middleware/auth.js"


const storage = multer.diskStorage({
    destination: function (req, file, cb) {

        cb(null, "files/events");

    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now();
        const extension = path.extname(file.originalname);
        const basename = path.basename(file.originalname, extension).replace(/\s+/g, '');
        cb(null, `${basename}-${uniqueSuffix}${extension}`);

    }
});

const attendanceUploadPath = "files/attendance";
const checklistUploadPath = "files/attachment";

if (!fs.existsSync(attendanceUploadPath)) {
    fs.mkdirSync(attendanceUploadPath, { recursive: true });
}

if (!fs.existsSync(checklistUploadPath)) {
    fs.mkdirSync(checklistUploadPath, { recursive: true });
}

const attendanceStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, attendanceUploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now();
        const extension = path.extname(file.originalname);
        const basename = path.basename(file.originalname, extension).replace(/\s+/g, "");
        cb(null, `${basename}-${uniqueSuffix}${extension}`);
    }
});

const checklistStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, checklistUploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now();
        const extension = path.extname(file.originalname);
        const basename = path.basename(file.originalname, extension).replace(/\s+/g, "");
        cb(null, `${basename}-${uniqueSuffix}${extension}`);
    }
});

var upload = multer({ storage: storage });
upload = upload.fields([
    { name: "attachment", maxCount: 10 },

]);

const attendanceUpload = multer({ storage: attendanceStorage }).fields([
    { name: "attendance", maxCount: 1 }
]);

const groupPhotoUpload = (req, res, next) => {
    const multerUpload = multer({ storage }).fields([
        { name: "group_photo", maxCount: 20 },
        { name: "group_photos", maxCount: 20 }
    ]);

    multerUpload(req, res, function (err) {
        if (err) {
            return res.status(400).json({
                status: false,
                message: err.message
            });
        }

        if (typeof req.body?.group_photos === "string") {
            try {
                req.body.group_photos = JSON.parse(req.body.group_photos);
            } catch {
                return res.status(400).json({
                    status: false,
                    message: "group_photos must be valid JSON"
                });
            }
        }

        next();
    });
};


const mediaUpload = (req, res, next) => {
    const multerUpload = multer({ storage }).fields([
        { name: "media_files", maxCount: 20 }
    ]);

    multerUpload(req, res, function (err) {
        if (err) {
            return res.status(400).json({
                status: false,
                message: err.message
            });
        }

        if (typeof req.body?.media_files === "string") {
            try {
                req.body.media_files = JSON.parse(req.body.media_files);
            } catch {
                return res.status(400).json({
                    status: false,
                    message: "media_files must be valid JSON"
                });
            }
        }

        next();
    });
};


export const uploadChecklist = (req, res, next) => {

    const multerUpload = multer({ storage: checklistStorage }).any();

    multerUpload(req, res, function (err) {

        if (err) {
            return res.status(400).json({
                status: false,
                message: err.message
            });
        }


        if (req.files && Array.isArray(req.files)) {

            const filesObj = {};

            for (const file of req.files) {

                if (!filesObj[file.fieldname]) {
                    filesObj[file.fieldname] = [];
                }

                filesObj[file.fieldname].push(file);
            }

            req.files = filesObj; //  overwrite
        }

        for (const field of ["items", "attachments", "removed_item_ids", "removed_attachment_ids"]) {
            if (typeof req.body[field] === "string") {
                try {
                    req.body[field] = JSON.parse(req.body[field]);
                } catch {
                    return res.status(400).json({
                        status: false,
                        message: `${field} must be valid JSON`
                    });
                }
            }
        }

        next();
    });
};

export const validateCreateChecklist = (req, res, next) => {


    if (req.body.items && typeof req.body.items === "string") {
        try {
            req.body.items = JSON.parse(req.body.items);
        } catch (err) {
            return res.status(400).json({
                status: false,
                message: "Invalid JSON format in items"
            });
        }
    }

    const { error } = createChecklistSchema.validate(req.body, {
        abortEarly: false
    });

    if (error) {
        return res.status(400).json({
            status: false,
            message: "Validation failed",
            errors: error.details.map(err => err.message)
        });
    }

    next();
};


const router = express.Router();

// -------------------- EVENT ROUTES --------------------

router.post("/event/createEvent", validateRequest(eventValidation.createEvent), eventController.createEvent);
router.post("/event/getMonthlySchedule", validateRequest(eventValidation.getMonthlySchedule), eventController.getMonthlySchedule);
router.post("/event/getEventsByStageWithKPIs", authenticate, validateRequest(eventValidation.getEventsByStageWithKPIs), eventController.getEventsByStageWithKPIs);
router.post("/event/downloadEventExcel", validateRequest(eventValidation.downloadEventExcel), eventController.downloadEventExcel);
router.get("/event/getEventById/:event_id", eventController.getEventById);
router.get("/event/getEventFullDetails/:event_id", authenticate, validateRequest(eventValidation.getEventFullDetails), eventController.getEventFullDetails);
router.post("/event/uploadQuotationFile", upload, validateRequest(eventValidation.uploadQuotationFile), eventController.uploadQuotationFile);
router.put("/event/updateEvent/:event_id", validateRequest(eventValidation.updateEvent), eventController.updateEvent);
router.delete("/event/deleteEvent/:event_id", authenticate, validateRequest(eventValidation.deleteEvent), eventController.deleteEvent);
router.put("/event/updateEventDeliverableDatesForAdmin/:event_deliverable_id", validateRequest(eventValidation.updateEventDeliverableDatesForAdmin), eventController.updateEventDeliverableDatesForAdmin);

// -------------------- CHECKLIST ROUTES --------------------

router.post("/checklist/createChecklist", uploadChecklist, validateRequest(eventValidation.createChecklist), checklistController.createChecklist);
router.post("/checklist/getChecklistByEvent/:event_id", validateRequest(eventValidation.getChecklistByEvent), checklistController.getChecklistByEvent);
router.get("/checklist/getChecklistByID/:checklist_id", validateRequest(eventValidation.getChecklistByID), checklistController.getChecklistByID);
router.get("/checklist/getEventFullDetails/:event_id", validateRequest(eventValidation.getChecklistEventFullDetails), checklistController.getEventFullDetails);
router.post("/checklist/checklistAction", validateRequest(eventValidation.checklistAction), checklistController.checklistAction);
router.put("/checklist/updateChecklist/:checklist_id", uploadChecklist, validateRequest(eventValidation.updateChecklist), checklistController.updateChecklist);

// -------------------- TEAM ROUTES --------------------
router.post("/team/createTeamAndAssignUsers", validateRequest(eventValidation.createTeamAndAssignUsers), teamController.createTeamAndAssignUsers);
router.get("/team/getTeamById/:event_team_id", validateRequest(eventValidation.getTeamById), teamController.getTeamById);
router.get("/team/getUserAssignedToTeamByTeamId/:event_team_id", validateRequest(eventValidation.getUserAssignedToTeamByTeamId), teamController.getUserAssignedToTeamByTeamId);
router.get("/team/getTeamsListByScheduledDates", validateRequest(eventValidation.getTeamsListByScheduledDates), teamController.getTeamsListByScheduledDates);
router.post("/team/downloadScheduledTeamDetailsExcel", validateRequest(eventValidation.downloadScheduledTeamDetails), teamController.downloadScheduledTeamDetailsExcel);
router.post("/team/downloadScheduledTeamDetailsPdf", validateRequest(eventValidation.downloadScheduledTeamDetails), teamController.downloadScheduledTeamDetailsPdf);
router.get("/team/getEventScheduleWithSkillsets/:event_id", teamController.getEventScheduleWithSkillsets);
router.get("/team/getAllTeamMembers", validateRequest(eventValidation.getAllTeamMembers), teamController.getAllTeamMembers);
router.get("/team/getAvailableTeamMembers", validateRequest(eventValidation.getAvailableTeamMembers), teamController.getAvailableTeamMembers);
router.get("/team/getAssignedTeamMembers/:event_id", teamController.getAssignedTeamMembers);
router.post("/team/markGroupPhoto", groupPhotoUpload, validateRequest(eventValidation.markGroupPhoto), teamController.markGroupPhoto);
router.put("/team/updateTeamAndAssignUsers/:event_team_id", validateRequest(eventValidation.updateTeamAndAssignUsers), teamController.updateTeamAndAssignUsers);


//Mobile
router.post("/team/respondToEventRequest", validateRequest(eventValidation.respondToEventRequest), teamController.respondToEventRequest);
router.get("/team/getUserEventRequests", authenticate, teamController.getUserEventRequests);

// -------------------- EQUIPMENT ROUTES --------------------

router.post("/equipment/assignEquipmentToUser", validateRequest(eventValidation.assignEquipmentToUser), equipmentController.assignEquipmentToUser);
router.get("/equipment/getUsersWithAssignedEquipment/:event_team_id", validateRequest(eventValidation.getUsersWithAssignedEquipment), equipmentController.getUsersWithAssignedEquipment);
router.post("/equipment/getAvailableEquipmentByUser", validateRequest(eventValidation.getAvailableEquipmentByUser), equipmentController.getAvailableEquipmentByUser);
router.post("/equipment/downloadScheduledEquipmentDetailsExcel", validateRequest(eventValidation.downloadScheduledEquipmentDetails), equipmentController.downloadScheduledEquipmentDetailsExcel);
router.post("/equipment/downloadScheduledEquipmentDetailsPdf", validateRequest(eventValidation.downloadScheduledEquipmentDetails), equipmentController.downloadScheduledEquipmentDetailsPdf);


// -------------------- ONSITE ROUTES --------------------

//mobile
router.post("/onsite/createDataTransfer",authenticate, validateRequest(eventValidation.createDataTransfer), onsiteController.createDataTransfer);
router.get("/onsite/getScheduleUsersWithAssignedEquipment/:event_schedule_id", authenticate, validateRequest(eventValidation.getScheduleUsersWithAssignedEquipment), onsiteController.getScheduleUsersWithAssignedEquipment);
router.put("/onsite/updateDataTransfer/:data_transfer_id", authenticate, validateRequest(eventValidation.updateDataTransfer), onsiteController.updateDataTransfer);
router.post("/onsite/manualPunchEquipment", validateRequest(eventValidation.manualPunchEquipment), onsiteController.manualPunchEquipment);
router.get("/onsite/getUserAssignedEvents/:filters",authenticate, validateRequest(eventValidation.getUserAssignedEvents), onsiteController.getUserAssignedEvents);
router.get("/onsite/getEventMedia/:event_team_id", onsiteController.getEventMedia);
router.get("/onsite/getAssignedEquipmentList/:event_team_assignment_id", onsiteController.getAssignedEquipmentList);
router.post("/onsite/getEquipmentPunchHistory", validateRequest(eventValidation.getEquipmentPunchHistory), onsiteController.getEquipmentPunchHistory);
router.post("/onsite/submitEventFeedback", authenticate, validateRequest(eventValidation.submitEventFeedback), onsiteController.submitEventFeedback);
router.post("/onsite/eventCheckIn", authenticate, attendanceUpload, validateRequest(eventValidation.eventCheckIn), onsiteController.eventCheckIn);
router.post("/onsite/eventCheckOut", authenticate, attendanceUpload, validateRequest(eventValidation.eventCheckOut), onsiteController.eventCheckOut);
router.get("/onsite/getEventAttendance/:event_team_assignment_id",authenticate, validateRequest(eventValidation.getEventAttendance), onsiteController.getEventAttendance);
router.get("/onsite/getFeedbackQuestions", onsiteController.getFeedbackQuestions);
router.get("/onsite/getEventFeedbackResponses/:event_schedule_id",authenticate, onsiteController.getEventFeedbackResponses);
router.post("/onsite/scanBarcodeAndPunchEquipment", validateRequest(eventValidation.scanBarcodeAndPunchEquipment), onsiteController.scanBarcodeAndPunchEquipment);
router.get("/onsite/getDataTransfers/:event_schedule_id", validateRequest(eventValidation.getDataTransfers), onsiteController.getDataTransfers);
router.get("/onsite/getEventDeliverables/:event_id", onsiteController.getEventDeliverables);
router.post("/onsite/getOnsiteOperationDetails", validateRequest(eventValidation.getOnsiteOperationDetails), onsiteController.getOnsiteOperationDetails);
router.post("/onsite/getEquipmentTrackingWithTimeline", validateRequest(eventValidation.getEquipmentTrackingWithTimeline), onsiteController.getEquipmentTrackingWithTimeline);
router.post("/onsite/markDeliverableComplete", authenticate, validateRequest(eventValidation.markDeliverableComplete), onsiteController.markDeliverableComplete);
router.post("/onsite/uploadEventMedia", authenticate, mediaUpload, validateRequest(eventValidation.uploadEventMedia), onsiteController.uploadEventMedia);

// -------------------- POST PRODUCTION ROUTES --------------------

router.post("/postProduction/createEditingAssignment", optionalAuthenticate, validateRequest(eventValidation.createEditingAssignment), postProductionController.createEditingAssignment);
router.post("/postProduction/createEditingTasks", optionalAuthenticate, validateRequest(eventValidation.createEditingTasks), postProductionController.createEditingTasks);
router.put("/postProduction/updateEditingTaskStatus", optionalAuthenticate, validateRequest(eventValidation.updateEditingTaskStatus), postProductionController.updateEditingTaskStatus);
router.get("/postProduction/getEditingDashboard/:event_id", postProductionController.getEditingDashboard);
router.get("/postProduction/getMyEditingTasks", authenticate, postProductionController.getMyEditingTasks);
router.get("/postProduction/completeEditingAssignment/:event_editing_assignment_id", optionalAuthenticate, validateRequest(eventValidation.completeEditingAssignment), postProductionController.completeEditingAssignment);
router.get("/postProduction/getTeamLeadTaskSummary", validateRequest(eventValidation.getTeamLeadTaskSummary), postProductionController.getTeamLeadTaskSummary);
router.get("/postProduction/getEditingDashboardByTeamLead/:team_lead_id", validateRequest(eventValidation.getEditingDashboardByTeamLead), postProductionController.getEditingDashboardByTeamLead);

export default router;
