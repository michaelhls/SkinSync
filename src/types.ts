export type Product = {
  id: string; name: string; inci: string; origin: 'catalog'|'scan'; confirmed: boolean;
  brand?: string; category?: string; actives?: string; source_url?: string; market?: string;
  reviewed_on?: string; eligible?: boolean; groups?: string[];
};
export type Rule = {product_a?:string;product_b?:string;review_status?:string;id:string;title:string;explanation:string;guidance:string;source_url:string;scope:string;exceptions:string;reviewed_on:string};
export type Analysis = {id:string;status:'pending'|'complete';result:{version:string;products:Product[];pairs:{a:string;b:string;findings:Rule[];limited:boolean}[];stacked:{name:string;count:number}[];warning_count:number;limited:boolean;created_at:string}};
export type Wallet = {trial:number;credits:number;available:number;bonus_awarded:boolean;pending_id:string|null};
