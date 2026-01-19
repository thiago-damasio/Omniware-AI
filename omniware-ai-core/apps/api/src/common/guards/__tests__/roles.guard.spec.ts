import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { Role } from '@prisma/client';
import { RolesGuard } from '../roles.guard';

describe('RolesGuard', () => {
    let rolesGuard: RolesGuard;
    let reflector: Reflector;

    beforeEach(() => {
        reflector = new Reflector();
        rolesGuard = new RolesGuard(reflector);
    });

    it('should be defined', () => {
        expect(rolesGuard).toBeDefined();
    });

    it('should return true if no roles are required', () => {
        const context = {
            getHandler: () => { },
            getClass: () => { },
            switchToHttp: () => ({
                getRequest: () => ({}),
            }),
        } as unknown as ExecutionContext;

        jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(null);

        expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('should return true if user has required role', () => {
        const context = {
            getHandler: () => { },
            getClass: () => { },
            switchToHttp: () => ({
                getRequest: () => ({
                    user: { role: Role.ADMIN },
                }),
            }),
        } as unknown as ExecutionContext;

        jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);

        expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('should return false if user does not have required role', () => {
        const context = {
            getHandler: () => { },
            getClass: () => { },
            switchToHttp: () => ({
                getRequest: () => ({
                    user: { role: Role.VIEWER },
                }),
            }),
        } as unknown as ExecutionContext;

        jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);

        expect(rolesGuard.canActivate(context)).toBe(false);
    });

    it('should return false if no user is present', () => {
        const context = {
            getHandler: () => { },
            getClass: () => { },
            switchToHttp: () => ({
                getRequest: () => ({}),
            }),
        } as unknown as ExecutionContext;

        jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);

        expect(rolesGuard.canActivate(context)).toBe(false);
    });
});
