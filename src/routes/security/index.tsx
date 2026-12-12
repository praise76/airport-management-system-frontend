import {createFileRoute,redirect} from '@tanstack/react-router';
// This dashboard has not shipped. The live Today and Reports screens remain available.
export const Route=createFileRoute('/security/')({beforeLoad:()=>{throw redirect({to:'/'});}});
