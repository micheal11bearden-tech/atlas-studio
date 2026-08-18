// Transition expressions for use with easing via xfade=transition=custom:expr='...'
// Each expression uses ld(0) for progress (set by the easing expression via st(0,...)).
// Sourced from xfade-easing (github.com/scriptituk/xfade-easing), P replaced with ld(0).
// "NATIVE" transitions (hblur, distance) have no expression equivalent.

export const TRANSITION_EXPR_MAP: Record<string, string> = {
	// Cuts & Fades
	fade: "A*ld(0)+B*(1-ld(0))",
	fadeblack: "st(1,ifnot(3-PLANE,255));st(2,st(2,clip((ld(0)-0.8)/0.2,0,1))*ld(2)*(3-2*ld(2)));st(2,A*ld(2)+ld(1)*(1-ld(2)));st(3,st(3,clip((ld(0)-0.2)/0.8,0,1))*ld(3)*(3-2*ld(3)));st(3,ld(1)*ld(3)+B*(1-ld(3)));ld(2)*ld(0)+ld(3)*(1-ld(0))",
	fadewhite: "st(1,255);st(2,st(2,clip((ld(0)-0.8)/0.2,0,1))*ld(2)*(3-2*ld(2)));st(2,A*ld(2)+ld(1)*(1-ld(2)));st(3,st(3,clip((ld(0)-0.2)/0.8,0,1))*ld(3)*(3-2*ld(3)));st(3,ld(1)*ld(3)+B*(1-ld(3)));ld(2)*ld(0)+ld(3)*(1-ld(0))",
	fadefast: "st(1,pow(ld(0),1+log(1+abs(A-B)/255)));A*ld(1)+B*(1-ld(1))",
	fadeslow: "st(1,pow(ld(0),1+log(2-abs(A-B)/255)));A*ld(1)+B*(1-ld(1))",
	fadegrays: "st(1,if(3-PLANE,(a0(X,Y)+a1(X,Y)+a2(X,Y))/3,A));st(2,if(3-PLANE,(b0(X,Y)+b1(X,Y)+b2(X,Y))/3,B));st(3,st(3,clip((ld(0)-0.8)/0.2,0,1))*ld(3)*(3-2*ld(3)));st(1,A*ld(3)+ld(1)*(1-ld(3)));st(3,st(3,clip((ld(0)-0.2)/0.8,0,1))*ld(3)*(3-2*ld(3)));st(2,ld(2)*ld(3)+B*(1-ld(3)));ld(1)*ld(0)+ld(2)*(1-ld(0))",
	dissolve: "st(1,(mod(sin(X*12.9898+Y*78.233)*43758.545,1)+ld(0))*2-1.5);if(gte(ld(1),0.5),A,B)",

	// Wipes
	wipeleft: "if(gt(X,W*ld(0)),B,A)",
	wiperight: "if(gt(X,W*(1-ld(0))),A,B)",
	wipeup: "if(gt(Y,H*ld(0)),B,A)",
	wipedown: "if(gt(Y,H*(1-ld(0))),A,B)",
	wipetl: "if(lte(Y,H*ld(0))*lte(X,W*ld(0)),A,B)",
	wipetr: "if(lte(Y,H*ld(0))*gt(X,W*(1-ld(0))),A,B)",
	wipebl: "if(gt(Y,H*(1-ld(0)))*lte(X,W*ld(0)),A,B)",
	wipebr: "if(gt(Y,H*(1-ld(0)))*gt(X,W*(1-ld(0))),A,B)",

	// Diagonal wipes
	diagtl: "st(1,1+X/W*Y/H-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	diagtr: "st(1,1+(W-1-X)/W*Y/H-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	diagbl: "st(1,1+X/W*(H-1-Y)/H-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	diagbr: "st(1,1+(W-1-X)/W*(H-1-Y)/H-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",

	// Slides
	slideleft: "st(1,trunc(-W*ld(0)));st(2,ld(1)+X);st(3,(ld(2)-trunc(ld(2)/W)*W)+W*between(ld(2),1-W,-1));if(between(ld(2),0,W-1),ifnot(PLANE,b0(ld(3),Y),ifnot(1-PLANE,b1(ld(3),Y),ifnot(2-PLANE,b2(ld(3),Y),b3(ld(3),Y)))),ifnot(PLANE,a0(ld(3),Y),ifnot(1-PLANE,a1(ld(3),Y),ifnot(2-PLANE,a2(ld(3),Y),a3(ld(3),Y)))))",
	slideright: "st(1,trunc(W*ld(0)));st(2,ld(1)+X);st(3,(ld(2)-trunc(ld(2)/W)*W));if(between(ld(2),0,W-1),ifnot(PLANE,b0(ld(3),Y),ifnot(1-PLANE,b1(ld(3),Y),ifnot(2-PLANE,b2(ld(3),Y),b3(ld(3),Y)))),ifnot(PLANE,a0(ld(3),Y),ifnot(1-PLANE,a1(ld(3),Y),ifnot(2-PLANE,a2(ld(3),Y),a3(ld(3),Y)))))",
	slideup: "st(1,trunc(-H*ld(0)));st(2,ld(1)+Y);st(3,(ld(2)-trunc(ld(2)/H)*H)+H*between(ld(2),1-H,-1));if(between(ld(2),0,H-1),ifnot(PLANE,b0(X,ld(3)),ifnot(1-PLANE,b1(X,ld(3)),ifnot(2-PLANE,b2(X,ld(3)),b3(X,ld(3))))),ifnot(PLANE,a0(X,ld(3)),ifnot(1-PLANE,a1(X,ld(3)),ifnot(2-PLANE,a2(X,ld(3)),a3(X,ld(3))))))",
	slidedown: "st(1,trunc(H*ld(0)));st(2,ld(1)+Y);st(3,(ld(2)-trunc(ld(2)/H)*H));if(between(ld(2),0,H-1),ifnot(PLANE,b0(X,ld(3)),ifnot(1-PLANE,b1(X,ld(3)),ifnot(2-PLANE,b2(X,ld(3)),b3(X,ld(3))))),ifnot(PLANE,a0(X,ld(3)),ifnot(1-PLANE,a1(X,ld(3)),ifnot(2-PLANE,a2(X,ld(3)),a3(X,ld(3))))))",

	// Cover
	coverleft: "st(1,trunc(-W*ld(0)));st(2,ld(1)+X);st(3,(ld(2)-trunc(ld(2)/W)*W)+W*between(ld(2),1-W,-1));if(between(ld(2),0,W-1),ifnot(PLANE,b0(ld(3),Y),ifnot(1-PLANE,b1(ld(3),Y),ifnot(2-PLANE,b2(ld(3),Y),b3(ld(3),Y)))),A)",
	coverright: "st(1,trunc(W*ld(0)));st(2,ld(1)+X);st(3,(ld(2)-trunc(ld(2)/W)*W));if(between(ld(2),0,W-1),ifnot(PLANE,b0(ld(3),Y),ifnot(1-PLANE,b1(ld(3),Y),ifnot(2-PLANE,b2(ld(3),Y),b3(ld(3),Y)))),A)",
	coverup: "st(1,trunc(-H*ld(0)));st(2,ld(1)+Y);st(3,(ld(2)-trunc(ld(2)/H)*H)+H*between(ld(2),1-H,-1));if(between(ld(2),0,H-1),ifnot(PLANE,b0(X,ld(3)),ifnot(1-PLANE,b1(X,ld(3)),ifnot(2-PLANE,b2(X,ld(3)),b3(X,ld(3))))),A)",
	coverdown: "st(1,trunc(H*ld(0)));st(2,ld(1)+Y);st(3,(ld(2)-trunc(ld(2)/H)*H));if(between(ld(2),0,H-1),ifnot(PLANE,b0(X,ld(3)),ifnot(1-PLANE,b1(X,ld(3)),ifnot(2-PLANE,b2(X,ld(3)),b3(X,ld(3))))),A)",

	// Reveal
	revealleft: "st(1,trunc(-W*ld(0)));st(2,ld(1)+X);st(3,(ld(2)-trunc(ld(2)/W)*W)+W*between(ld(2),1-W,-1));if(between(ld(2),0,W-1),B,ifnot(PLANE,a0(ld(3),Y),ifnot(1-PLANE,a1(ld(3),Y),ifnot(2-PLANE,a2(ld(3),Y),a3(ld(3),Y)))))",
	revealright: "st(1,trunc(W*ld(0)));st(2,ld(1)+X);st(3,(ld(2)-trunc(ld(2)/W)*W));if(between(ld(2),0,W-1),B,ifnot(PLANE,a0(ld(3),Y),ifnot(1-PLANE,a1(ld(3),Y),ifnot(2-PLANE,a2(ld(3),Y),a3(ld(3),Y)))))",
	revealup: "st(1,trunc(-H*ld(0)));st(2,ld(1)+Y);st(3,(ld(2)-trunc(ld(2)/H)*H)+H*between(ld(2),1-H,-1));if(between(ld(2),0,H-1),B,ifnot(PLANE,a0(X,ld(3)),ifnot(1-PLANE,a1(X,ld(3)),ifnot(2-PLANE,a2(X,ld(3)),a3(X,ld(3))))))",
	revealdown: "st(1,trunc(H*ld(0)));st(2,ld(1)+Y);st(3,(ld(2)-trunc(ld(2)/H)*H));if(between(ld(2),0,H-1),B,ifnot(PLANE,a0(X,ld(3)),ifnot(1-PLANE,a1(X,ld(3)),ifnot(2-PLANE,a2(X,ld(3)),a3(X,ld(3))))))",

	// Shape
	circleopen: "st(1,hypot(W/2,H/2));st(2,(ld(0)-0.5)*3);st(1,hypot(X-W/2,Y-H/2)/ld(1)+ld(2));st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));A*ld(1)+B*(1-ld(1))",
	circleclose: "st(1,hypot(W/2,H/2));st(2,(0.5-ld(0))*3);st(1,hypot(X-W/2,Y-H/2)/ld(1)+ld(2));st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	circlecrop: "st(1,(2*abs(ld(0)-0.5))^3*hypot(W/2,H/2));st(2,hypot(X-W/2,Y-H/2));if(lt(ld(1),ld(2)),ifnot(3-PLANE,255),if(lt(ld(0),0.5),B,A))",
	rectcrop: "st(1,abs(ld(0)-0.5));if(lt(abs(X-W/2),ld(1)*W)*lt(abs(Y-H/2),ld(1)*H),if(lt(ld(0),0.5),B,A),ifnot(3-PLANE,255))",
	radial: "st(1,atan2(X-W/2,Y-H/2)-(ld(0)-0.5)*PI*2.5);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",

	// Zoom & Scale
	zoomin: "st(1,st(1,clip((ld(0)-0.5)/0.5,0,1))*ld(1)*(3-2*ld(1)));st(2,0.5+(X/W-0.5)*ld(1));st(3,0.5+(Y/H-0.5)*ld(1));st(2,ceil(ld(2)*(W-1)));st(3,ceil(ld(3)*(H-1)));st(1,ifnot(PLANE,a0(ld(2),ld(3)),ifnot(1-PLANE,a1(ld(2),ld(3)),ifnot(2-PLANE,a2(ld(2),ld(3)),a3(ld(2),ld(3))))));st(2,st(2,clip(ld(0)/0.5,0,1))*ld(2)*(3-2*ld(2)));ld(1)*ld(2)+B*(1-ld(2))",
	squeezeh: "st(1,0.5+(Y/H-0.5)/ld(0));if(ld(0)*between(ld(1),0,1),st(1,ld(1)*H);ifnot(PLANE,a0(X,ld(1)),ifnot(1-PLANE,a1(X,ld(1)),ifnot(2-PLANE,a2(X,ld(1)),a3(X,ld(1))))),B)",
	squeezev: "st(1,0.5+(X/W-0.5)/ld(0));if(ld(0)*between(ld(1),0,1),st(1,ld(1)*W);ifnot(PLANE,a0(ld(1),Y),ifnot(1-PLANE,a1(ld(1),Y),ifnot(2-PLANE,a2(ld(1),Y),a3(ld(1),Y)))),B)",

	// Smooth (blur-like)
	smoothleft: "st(1,1+X/W-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	smoothright: "st(1,1+(W-1-X)/W-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	smoothup: "st(1,1+Y/H-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	smoothdown: "st(1,1+(H-1-Y)/H-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",

	// Wind
	hlwind: "st(1,1-X/W);st(2,mod(sin(Y*78.233)*43758.545,1));st(1,ld(1)*0.8+ld(2)*0.2-(1-ld(0))*1.2);st(1,st(1,clip(ld(1)/-0.2,0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	hrwind: "st(1,X/W);st(2,mod(sin(Y*78.233)*43758.545,1));st(1,ld(1)*0.8+ld(2)*0.2-(1-ld(0))*1.2);st(1,st(1,clip(ld(1)/-0.2,0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	vuwind: "st(1,1-Y/H);st(2,mod(sin(X*12.9898)*43758.545,1));st(1,ld(1)*0.8+ld(2)*0.2-(1-ld(0))*1.2);st(1,st(1,clip(ld(1)/-0.2,0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	vdwind: "st(1,Y/H);st(2,mod(sin(X*12.9898)*43758.545,1));st(1,ld(1)*0.8+ld(2)*0.2-(1-ld(0))*1.2);st(1,st(1,clip(ld(1)/-0.2,0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",

	// Slice
	hlslice: "st(1,X/W);st(2,ld(1)-ld(0)*1.5);st(2,st(2,clip((ld(2)+0.5)/0.5,0,1))*ld(2)*(3-2*ld(2)));st(1,mod(10*ld(1),1));if(gt(ld(2),ld(1)),B,A)",
	hrslice: "st(1,(W-1-X)/W);st(2,ld(1)-ld(0)*1.5);st(2,st(2,clip((ld(2)+0.5)/0.5,0,1))*ld(2)*(3-2*ld(2)));st(1,mod(10*ld(1),1));if(gt(ld(2),ld(1)),B,A)",
	vuslice: "st(1,Y/H);st(2,ld(1)-ld(0)*1.5);st(2,st(2,clip((ld(2)+0.5)/0.5,0,1))*ld(2)*(3-2*ld(2)));st(1,mod(10*ld(1),1));if(gt(ld(2),ld(1)),B,A)",
	vdslice: "st(1,(H-1-Y)/H);st(2,ld(1)-ld(0)*1.5);st(2,st(2,clip((ld(2)+0.5)/0.5,0,1))*ld(2)*(3-2*ld(2)));st(1,mod(10*ld(1),1));if(gt(ld(2),ld(1)),B,A)",

	// Stylized
	vertopen: "st(1,2-abs(2*X/W-1)-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	vertclose: "st(1,1+abs(2*X/W-1)-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	horzopen: "st(1,2-abs(2*Y/H-1)-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	horzclose: "st(1,1+abs(2*Y/H-1)-ld(0)*2);st(1,st(1,clip(ld(1),0,1))*ld(1)*(3-2*ld(1)));B*ld(1)+A*(1-ld(1))",
	pixelize: "st(1,min(ld(0),1-ld(0)));st(1,ceil(ld(1)*50)/50);st(2,2*ld(1)*min(W,H)/20);st(3,ld(2));st(2,if(gt(ld(1),0),min((floor(X/ld(2))+0.5)*ld(2),W-1),X));st(3,if(gt(ld(1),0),min((floor(Y/ld(3))+0.5)*ld(3),H-1),Y));st(1,ifnot(PLANE,a0(ld(2),ld(3)),ifnot(1-PLANE,a1(ld(2),ld(3)),ifnot(2-PLANE,a2(ld(2),ld(3)),a3(ld(2),ld(3))))));st(2,ifnot(PLANE,b0(ld(2),ld(3)),ifnot(1-PLANE,b1(ld(2),ld(3)),ifnot(2-PLANE,b2(ld(2),ld(3)),b3(ld(2),ld(3))))));ld(1)*ld(0)+ld(2)*(1-ld(0))",
};

export function combineEasingAndTransition(
	easingExpr: string,
	transitionExpr: string,
): string {
	return `${easingExpr};${transitionExpr}`;
}

export function hasTransitionExpr(xfadeName: string): boolean {
	return xfadeName in TRANSITION_EXPR_MAP;
}
