import http from 'node:http'
import pg from 'pg'
const db=new pg.Pool({connectionTimeoutMillis:3000,query_timeout:4000})
db.on('error',e=>console.error(e.code))
const server=http.createServer(async(req,res)=>{
 const send=(code,data)=>{
  res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
 }
 try{
  if(req.url==='/live')return send(200,{ok:true})
  if(req.url==='/ready'){
   await db.query('SELECT id FROM notes LIMIT 0')
   return send(200,{ok:true})
  }
  const route=req.url.match(/^\/api\/notes(?:\/([1-9][0-9]{0,17}))?$/)
  if(!route)return send(404,{})
  const id=route[1]
  if(!id&&req.method==='GET')return send(200,(await db.query('SELECT * FROM notes ORDER BY id DESC')).rows)
  if(id&&req.method==='DELETE'){
   const result=await db.query('DELETE FROM notes WHERE id=$1',[id])
   return send(result.rowCount?200:404,{})
  }
  if(req.method!==(id?'PATCH':'POST'))return send(405,{})
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{})
  let body=''
  req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;if(body.length>26000)return send(413,{})}
  const {text,c=3,saved}=JSON.parse(body)||{}
  let result
  if(id&&typeof saved==='boolean'){
   result=await db.query('UPDATE notes SET saved=$1 WHERE id=$2 RETURNING *',[saved,id])
  }else{
   if(typeof text!=='string'||!text.trim()||text.length>4000||text.includes('\0')||!Number.isInteger(c)||c<0||c>3)return send(400,{})
   result=id?await db.query('UPDATE notes SET text=$1,c=$2 WHERE id=$3 RETURNING *',[text.trim(),c,id])
            :await db.query('INSERT INTO notes(text,c) VALUES($1,$2) RETURNING *',[text.trim(),c])
  }
  return result.rowCount?send(id?200:201,result.rows[0]):send(404,{})
 }catch(e){send(e instanceof SyntaxError?400:503,{error:'Request failed'})}
})
server.listen(3000)
process.on('SIGTERM',()=>server.close(()=>db.end()))
