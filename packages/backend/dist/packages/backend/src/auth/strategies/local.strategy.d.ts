import { Strategy } from 'passport-local';
import { AuthService } from '../auth.service';
import { UserDocument } from '../../schemas/user.schema';
declare const LocalStrategy_base: new (...args: any[]) => Strategy;
export declare class LocalStrategy extends LocalStrategy_base {
    private authService;
    constructor(authService: AuthService);
    validate(email: string, password: string): Promise<UserDocument>;
}
export {};
//# sourceMappingURL=local.strategy.d.ts.map