--ライトロード・プリースト ジェニス
--Jenis, Lightsworn Mender
--Learn Retro edison version: the End Phase effect is once per turn only when it resolves, so a negated activation (e.g. by Light and Darkness Dragon) activates again, per the edisonformat.net compendium on Phase Triggers.
local s,id=GetID()
function s.initial_effect(c)
	--recover&damage
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,0))
	e1:SetCategory(CATEGORY_DAMAGE+CATEGORY_RECOVER)
	e1:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_F)
	e1:SetCode(EVENT_PHASE+PHASE_END)
	e1:SetRange(LOCATION_MZONE)
	e1:SetCondition(s.edcon(s.lpcon))
	e1:SetTarget(s.lptg)
	e1:SetOperation(s.edop(s.lpop))
	c:RegisterEffect(e1)
	if s.discard==nil then
		s.discard=true
		s[0]=false
		s[1]=false
		local e2=Effect.CreateEffect(c)
		e2:SetType(EFFECT_TYPE_CONTINUOUS+EFFECT_TYPE_FIELD)
		e2:SetCode(EVENT_PHASE_START|PHASE_DRAW)
		e2:SetOperation(s.reset)
		Duel.RegisterEffect(e2,0)
		local e3=Effect.CreateEffect(c)
		e3:SetType(EFFECT_TYPE_CONTINUOUS+EFFECT_TYPE_FIELD)
		e3:SetCode(EVENT_TO_GRAVE)
		e3:SetOperation(s.set)
		Duel.RegisterEffect(e3,0)
	end
end
s.listed_series={SET_LIGHTSWORN}
function s.reset(e,tp,eg,ep,ev,re,r,rp)
	s[0]=false
	s[1]=false
end
function s.cfilter(c)
	return c:GetPreviousLocation()==LOCATION_DECK
end
function s.set(e,tp,eg,ep,ev,re,r,rp)
	if not re then return false end
	local rc=re:GetHandler()
	if (r&REASON_EFFECT)>0 and rc:IsSetCard(SET_LIGHTSWORN) and eg:IsExists(s.cfilter,1,nil) then
		s[rp]=true
	end
end
function s.lpcon(e,tp,eg,ep,ev,re,r,rp)
	return tp==Duel.GetTurnPlayer() and s[tp]
end
function s.lptg(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	Duel.SetOperationInfo(0,CATEGORY_RECOVER,nil,0,tp,500)
	Duel.SetOperationInfo(0,CATEGORY_DAMAGE,nil,0,1-tp,500)
end
function s.lpop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if c:GetControler()~=tp or not c:IsRelateToEffect(e) or c:IsFacedown() then return end
	Duel.Recover(tp,500,REASON_EFFECT)
	Duel.Damage(1-tp,500,REASON_EFFECT)
end
--Edison: once per turn counted on resolution, not on activation (a negated phase trigger isn't used up)
function s.edcon(f)
	return function(e,...) return not e:GetHandler():HasFlagEffect(id) and f(e,...) end
end
function s.edop(f)
	return function(e,...)
		e:GetHandler():RegisterFlagEffect(id,RESET_EVENT|RESETS_STANDARD|RESET_PHASE|PHASE_END,0,1)
		return f(e,...)
	end
end
--Edison: the effect counts as used once it resolves, even if Skill Drain negated it on resolution (a player's report, 2026-12-03:
--under Skill Drain it activated and was negated forever). Only a negated activation (Light and Darkness Dragon) lets it activate again.
local ed_init=s.initial_effect
function s.initial_effect(c)
	ed_init(c)
	local w=Effect.CreateEffect(c)
	w:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	w:SetProperty(EFFECT_FLAG_CANNOT_DISABLE+EFFECT_FLAG_UNCOPYABLE)
	w:SetCode(EVENT_CHAIN_DISABLED)
	w:SetRange(LOCATION_MZONE)
	w:SetOperation(function(we,tp,eg,ep,ev,re,r,rp)
		if re and re:GetHandler()==we:GetHandler() and re:GetCode()==EVENT_PHASE+PHASE_END then
			we:GetHandler():RegisterFlagEffect(id,RESET_EVENT|RESETS_STANDARD|RESET_PHASE|PHASE_END,0,1)
		end
	end)
	c:RegisterEffect(w)
end
