// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
const {mutate}=vi.hoisted(()=>({mutate:vi.fn()}));
vi.mock('../api',()=>({useWithdrawRoster:()=>({mutate,isPending:false})}));
vi.mock('sonner',()=>({toast:{success:vi.fn(),error:vi.fn()}}));
import {WithdrawRosterActions} from './WithdrawRosterActions';
afterEach(()=>{cleanup();vi.clearAllMocks()});

it('shows nothing when the server allows neither action',()=>{render(<WithdrawRosterActions roster={{id:'r'}} onDeleted={vi.fn()}/>);expect(screen.queryByRole('button')).toBeNull();});

it('asks an HOU for a reason before unpublishing, and offers no delete',()=>{render(<WithdrawRosterActions roster={{id:'r',canUnpublish:true,canDeletePublished:false}} onDeleted={vi.fn()}/>);expect(screen.queryByRole('button',{name:'Delete roster'})).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Unpublish'}));const confirm=screen.getByRole('button',{name:'Unpublish roster'}) as HTMLButtonElement;expect(confirm.disabled).toBe(true);fireEvent.change(screen.getByLabelText('Reason'),{target:{value:'  Wrong dates  '}});fireEvent.click(confirm);expect(mutate).toHaveBeenCalledWith({id:'r',action:'unpublish',reason:'Wrong dates'},expect.anything());});

it('leaves the roster page only after an admin delete succeeds',()=>{const onDeleted=vi.fn();render(<WithdrawRosterActions roster={{id:'r',canDeletePublished:true}} onDeleted={onDeleted}/>);fireEvent.click(screen.getByRole('button',{name:'Delete roster'}));fireEvent.change(screen.getByLabelText('Reason'),{target:{value:'Wrong people'}});fireEvent.click(screen.getByRole('button',{name:'Delete roster'}));expect(mutate).toHaveBeenCalledWith({id:'r',action:'delete',reason:'Wrong people'},expect.anything());expect(onDeleted).not.toHaveBeenCalled();mutate.mock.calls[0][1].onSuccess();expect(onDeleted).toHaveBeenCalledOnce();});
