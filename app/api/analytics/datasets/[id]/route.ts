import {getDataset} from "../../../../../lib/sql-analytics";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 try{return Response.json(getDataset((await params).id),{headers:{"Cache-Control":"no-store"}});}
 catch{return Response.json({error:"Invalid dataset ID or parameters"},{status:400});}
}
