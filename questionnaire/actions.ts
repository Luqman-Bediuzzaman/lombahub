'use server';
import {requireOwner} from '@/lib/editorial/owner';
import {redirect} from 'next/navigation';
import {manage} from './store';
import {uuid} from './policy';
export async function manageFeedback(form:FormData){await requireOwner();const action=form.get('action'),rawRevision=form.get('revision'),id=form.get('id'),title=form.get('title');const revision=Number(rawRevision);let result='invalid';if(typeof rawRevision==='string'&&/^\d+$/.test(rawRevision)&&Number.isSafeInteger(revision)&&revision>=0&&(action==='new'||action==='pause'||action==='resume')&&(action==='new'?typeof title==='string'&&title.trim().length>0&&title.trim().length<=100:typeof id==='string'&&uuid.test(id))){try{result=await manage(action,revision,typeof id==='string'?id:'',typeof title==='string'?title.trim():'')?'saved':'stale';}catch{result='failed';}}redirect('/admin/review/feedback?result='+result);}
