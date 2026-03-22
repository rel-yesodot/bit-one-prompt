import Joi from 'joi';

export const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

export const createRequestSchema = Joi.object({
  receiverId: Joi.string().required(),
  amount: Joi.number().positive().required(),
  note: Joi.string().optional().allow(''),
});

export const approveRequestSchema = Joi.object({
  requestId: Joi.string().required(),
});
