import 'dotenv/config';
import express from 'express';
import {rateLimit} from 'express-rate-limit';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import {can,text,username,password,date,amount} from './rules.js';
const secret=process.env.JWT_SECRET;
if(!secret||secret.length<32)throw Error('Set JWT_SECRET (32+ characters)');
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'16kb'}));
const schema=(fields)=>new mongoose.Schema(fields,{timestamps:true});
const id=mongoose.Schema.Types.ObjectId;
const User=mongoose.model('User',schema({username:{type:String,unique:true,required:true},password:{type:String,required:true,select:false},name:String,role:{type:String,enum:['admin','doctor','receptionist']},specialty:String}));
const Patient=mongoose.model('Patient',schema({name:String,reference:String}));
const Appointment=mongoose.model('Appointment',schema({patient:{type:id,ref:'Patient'},doctor:{type:id,ref:'User'},date:String,time:String,status:{type:String,enum:['Scheduled','Completed','Cancelled'],default:'Scheduled'}}));
Appointment.schema.index({doctor:1,date:1,time:1},{unique:true,partialFilterExpression:{status:'Scheduled'}});
const Note=mongoose.model('Note',schema({appointment:{type:id,ref:'Appointment'},patient:{type:id,ref:'Patient'},doctor:{type:id,ref:'User'},record:String}));
const Invoice=mongoose.model('Invoice',schema({patient:{type:id,ref:'Patient'},description:String,amount:Number,status:{type:String,enum:['Unpaid','Paid'],default:'Unpaid'}}));
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const bad=(res,msg)=>res.status(400).json({error:msg});
const validId=v=>typeof v==='string'&&/^[a-f0-9]{24}$/i.test(v);
const validTime=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
app.post('/api/login',rateLimit({windowMs:900000,limit:30,message:{error:'Too many attempts'}}),wrap(async(req,res)=>{
 const b=req.body||{};if(!username(b.username)||!password(b.password))return bad(res,'Invalid credentials');
 const u=await User.findOne({username:b.username.toLowerCase()}).select('+password');
 if(!u||!await bcrypt.compare(b.password,u.password))return res.status(401).json({error:'Invalid credentials'});
 res.json({token:jwt.sign({sub:String(u._id)},secret,{expiresIn:'2h',algorithm:'HS256'}),name:u.name,role:u.role});
}));
app.use('/api',wrap(async(req,res,next)=>{
 let sub;try{sub=jwt.verify(req.headers.authorization?.split(' ')[1],secret,{algorithms:['HS256']}).sub}catch{return res.status(401).json({error:'Sign in required'})}
 const u=await User.findById(sub);if(!u)return res.status(401).json({error:'Sign in required'});req.user=u;next();
}));
app.use('/api',rateLimit({windowMs:60000,limit:180,message:{error:'Too many requests'}}));
const permit=(resource,action)=>(req,res,next)=>can(req.user.role,resource,action)?next():res.status(403).json({error:'Permission denied'});
const doctorScope=req=>req.user.role==='doctor'?{doctor:req.user._id}:{};
const patientScope=async req=>req.user.role==='doctor'?{_id:{$in:await Appointment.distinct('patient',doctorScope(req))}}:{};
app.get('/api/patients',permit('patients','read'),wrap(async(req,res)=>res.json(await Patient.find(await patientScope(req)).sort('-createdAt').limit(500))));
app.post('/api/patients',permit('patients','write'),wrap(async(req,res)=>{
 const name=text(req.body?.name,80),reference=text(req.body?.reference,40);
 if(!name||!reference)return bad(res,'Enter a fictional name and demo reference');
 res.status(201).json(await Patient.create({name,reference}));
}));
app.get('/api/staff',permit('staff','read'),wrap(async(req,res)=>res.json(await User.find(req.user.role==='receptionist'?{role:'doctor'}:{}).select('username name role specialty').sort('name').limit(500))));
app.post('/api/staff',permit('staff','write'),wrap(async(req,res)=>{
 const b=req.body||{},name=text(b.name,80);
 if(!name||!username(b.username)||!password(b.password)||!['doctor','receptionist'].includes(b.role))return bad(res,'Enter name, valid username, role and password of 12–72 bytes');
 const u=await User.create({name,username:b.username.toLowerCase(),password:await bcrypt.hash(b.password,12),role:b.role,specialty:text(b.specialty,60)||''});
 res.status(201).json({_id:u._id,name:u.name,username:u.username,role:u.role,specialty:u.specialty});
}));
app.get('/api/appointments',permit('appointments','read'),wrap(async(req,res)=>res.json(await Appointment.find(doctorScope(req)).populate('patient','name reference').populate('doctor','name specialty').sort({date:1,time:1}).limit(500))));
app.post('/api/appointments',permit('appointments','write'),wrap(async(req,res)=>{
 const b=req.body||{};
 if(!validId(b.patient)||!validId(b.doctor)||!date(b.date)||!validTime(b.time))return bad(res,'Select patient, doctor, date and time');
 if(!await Patient.exists({_id:b.patient})||!await User.exists({_id:b.doctor,role:'doctor'}))return bad(res,'Patient or doctor not found');
 res.status(201).json(await Appointment.create({patient:b.patient,doctor:b.doctor,date:b.date,time:b.time}));
}));
app.patch('/api/appointments/:id',permit('appointments','write'),wrap(async(req,res)=>{
 if(!validId(req.params.id)||!['Completed','Cancelled'].includes(req.body?.status))return bad(res,'Invalid appointment update');
 const a=await Appointment.findOneAndUpdate({_id:req.params.id,status:'Scheduled'},{$set:{status:req.body.status}},{new:true});
 res.status(a?200:404).json(a||{error:'Scheduled appointment not found'});
}));
app.get('/api/notes',permit('notes','read'),wrap(async(req,res)=>res.json(await Note.find(doctorScope(req)).populate('patient','name').populate('doctor','name').sort('-createdAt').limit(500))));
app.post('/api/notes',permit('notes','write'),wrap(async(req,res)=>{
 const b=req.body||{},record=text(b.record,1000);
 if(!validId(b.appointment)||!record)return bad(res,'Select appointment and enter a fictional record');
 const a=await Appointment.findOne({_id:b.appointment,doctor:req.user._id,status:{$ne:'Cancelled'}});
 if(!a)return res.status(404).json({error:'Appointment not found'});
 res.status(201).json(await Note.create({appointment:a._id,patient:a.patient,doctor:req.user._id,record}));
}));
app.get('/api/invoices',permit('invoices','read'),wrap(async(req,res)=>res.json(await Invoice.find().populate('patient','name reference').sort('-createdAt').limit(500))));
app.post('/api/invoices',permit('invoices','write'),wrap(async(req,res)=>{
 const b=req.body||{},description=text(b.description,120);
 if(!validId(b.patient)||!description||!amount(b.amount)||!await Patient.exists({_id:b.patient}))return bad(res,'Enter patient, description and positive whole-rupee amount');
 res.status(201).json(await Invoice.create({patient:b.patient,description,amount:b.amount}));
}));
app.patch('/api/invoices/:id',permit('invoices','write'),wrap(async(req,res)=>{
 if(!validId(req.params.id)||req.body?.status!=='Paid')return bad(res,'Invalid invoice update');
 const v=await Invoice.findOneAndUpdate({_id:req.params.id,status:'Unpaid'},{$set:{status:'Paid'}},{new:true});
 res.status(v?200:404).json(v||{error:'Unpaid invoice not found'});
}));
app.get('/api/dashboard',wrap(async(req,res)=>{
 const appointments=doctorScope(req);
 const result={patients:await Patient.countDocuments(await patientScope(req)),appointments:await Appointment.countDocuments(appointments),scheduled:await Appointment.countDocuments({...appointments,status:'Scheduled'}),completed:await Appointment.countDocuments({...appointments,status:'Completed'})};
 if(can(req.user.role,'invoices','read')){
 const sums=await Invoice.aggregate([{$group:{_id:'$status',total:{$sum:'$amount'},count:{$sum:1}}}]);
 result.paid=sums.find(x=>x._id==='Paid')?.total||0;result.unpaid=sums.find(x=>x._id==='Unpaid')?.total||0;
 result.revenue=await Invoice.aggregate([{$match:{status:'Paid'}},{$group:{_id:{$dateToString:{format:'%Y-%m',date:'$createdAt'}},total:{$sum:'$amount'}}},{$sort:{_id:-1}},{$limit:6},{$sort:{_id:1}}]);
 }res.json(result);
}));
app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
app.use(express.static('dist'));app.get('*',(req,res)=>res.sendFile(path.resolve('dist/index.html')));
app.use((err,req,res,next)=>res.status(err.code===11000?409:err.status===400||err.name==='CastError'||err.name==='ValidationError'?400:500).json({error:err.code===11000?'Username or appointment slot already exists':'Request could not be completed'}));
await mongoose.connect(process.env.MONGODB_URI);
await Promise.all([User.init(),Appointment.init()]);
if(!await User.exists({role:'admin'})){
 if(!password(process.env.ADMIN_PASSWORD)||process.env.ADMIN_PASSWORD==='replace-with-unique-password')throw Error('Set a unique ADMIN_PASSWORD (12–72 bytes) for initial setup');
 await User.create({username:'admin',name:'Demo administrator',role:'admin',password:await bcrypt.hash(process.env.ADMIN_PASSWORD,12)});
}
app.listen(Number(process.env.PORT||3002),process.env.HOST||'127.0.0.1',()=>console.log('MediCare Pro ready'));
