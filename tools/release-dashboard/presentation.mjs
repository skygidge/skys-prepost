export function newestMessages(rows = []) {
  return [...rows].map((row,index)=>({row,index})).sort((a,b)=>(Date.parse(b.row.at)||0)-(Date.parse(a.row.at)||0)||b.index-a.index).map(x=>x.row)
}
const states={
  ongoing:{color:'blue',label:'Ongoing work',animated:true},
  input:{color:'orange',label:'Needs your input',animated:false},
  failure:{color:'red',label:'Failure',animated:false},
  claude:{color:'purple',label:'Job is with Claude',animated:true},
  completed:{color:'gray',label:'Complete',animated:false},
  pending:{color:'gray',label:'Not started',animated:false},
}
export const workStatus = key => states[key] || states.pending
