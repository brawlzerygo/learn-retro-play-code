--ライトロード・ドラゴン グラゴニス
--Gragonith, Lightsworn Dragon
--Learn Retro edison version: the End Phase effect is once per turn only when it resolves, so a negated activation (e.g. by Light and Darkness Dragon) activates again, per the edisonformat.net compendium on Phase Triggers.
local s,id=GetID()
function s.initial_effect(c)
	--atk def
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_SINGLE)
	e1:SetProperty(EFFECT_FLAG_SINGLE_RANGE)
	e1:SetRange(LOCATION_MZONE)
	e1:SetCode(EFFECT_UPDATE_ATTACK)
	e1:SetValue(s.value)
	c:RegisterEffect(e1)
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_SINGLE)
	e2:SetProperty(EFFECT_FLAG_SINGLE_RANGE)
	e2:SetRange(LOCATION_MZONE)
	e2:SetCode(EFFECT_UPDATE_DEFENSE)
	e2:SetValue(s.value)
	c:RegisterEffect(e2)
	--pierce
	local e3=Effect.CreateEffect(c)
	e3:SetType(EFFECT_TYPE_SINGLE)
	e3:SetCode(EFFECT_PIERCE)
	c:RegisterEffect(e3)
	--discard deck
	local e4=Effect.CreateEffect(c)
	e4:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_F)
	e4:SetDescription(aux.Stringid(id,0))
	e4:SetCategory(CATEGORY_DECKDES)
	e4:SetCode(EVENT_PHASE+PHASE_END)
	e4:SetRange(LOCATION_MZONE)
	e4:SetCondition(s.edcon(s.discon))
	e4:SetTarget(s.distg)
	e4:SetOperation(s.edop(s.disop))
	c:RegisterEffect(e4)
end
s.listed_series={SET_LIGHTSWORN}
function s.filter(c)
	return c:IsSetCard(SET_LIGHTSWORN) and c:IsMonster()
end
function s.value(e,c)
	local g=Duel.GetMatchingGroup(s.filter,c:GetControler(),LOCATION_GRAVE,0,nil)
	local ct=g:GetClassCount(Card.GetCode)
	return ct*300
end
function s.discon(e,tp,eg,ep,ev,re,r,rp)
	return tp==Duel.GetTurnPlayer()
end
function s.distg(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	Duel.SetOperationInfo(0,CATEGORY_DECKDES,nil,0,tp,3)
end
function s.disop(e,tp,eg,ep,ev,re,r,rp)
	Duel.DiscardDeck(tp,3,REASON_EFFECT)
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
