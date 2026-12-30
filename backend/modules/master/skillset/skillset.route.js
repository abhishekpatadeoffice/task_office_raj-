import express from "express";
import skillsetController from "./skillset.controller.js";
import skillsetValidation from "./skillset.validation.js";
import { validateRequest } from "../../../util/validateRequest.js";

const router = express.Router();

router.post("/createSkillset", validateRequest(skillsetValidation.createSkillset), skillsetController.createSkillset);
router.post("/getAllSkillsets", validateRequest(skillsetValidation.getAllSkillsets), skillsetController.getAllSkillsets);
router.get("/getAllSkillForDropdown", skillsetController.getAllSkillForDropdown);
router.get("/getSkillsetById/:skillset_id", validateRequest(skillsetValidation.getSkillsetById), skillsetController.getSkillsetById);
router.put("/updateSkillset/:skillset_id", validateRequest(skillsetValidation.updateSkillset), skillsetController.updateSkillset);

export default router;
