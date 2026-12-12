import {beforeEach,expect,it,vi} from 'vitest';
import {api} from './client';
import {getPositions,updatePosition} from './positions';
vi.mock('./client',()=>({api:{get:vi.fn(),patch:vi.fn()}}));
beforeEach(()=>vi.clearAllMocks());
it('maps stored positionLevel and reportsToPositionId into the display model',async()=>{vi.mocked(api.get).mockResolvedValue({data:{data:[{id:'p',title:'Unit supervisor',positionLevel:4,reportsToPositionId:'hod'}]}});expect((await getPositions())[0]).toMatchObject({level:4,reportsToId:'hod'})});
it('sends edits using the actual server reporting-link fields',async()=>{vi.mocked(api.patch).mockResolvedValue({data:{data:{id:'p',positionLevel:3,reportsToPositionId:'hod'}}});await updatePosition('p',{level:3,reportsToId:'hod'});expect(api.patch).toHaveBeenCalledWith('/positions/p',{positionLevel:3,reportsToPositionId:'hod'})});
