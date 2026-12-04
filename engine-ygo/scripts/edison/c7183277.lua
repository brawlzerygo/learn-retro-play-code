--ライトロード・ドルイド オルクス
--Aurkus, Lightsworn Druid
--Learn Retro edison version: the End Phase effect is once per turn only when it resolves, so a negated activation (e.g. by Light and Darkness Dragon) activates again, per the edisonformat.net compendium on Phase Triggers.
local s,id=GetID()
function s.initial_effect(c)
	--Neither player can target "Lightsworn" monsters (anywhere) with card effects
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_FIELD)
	e1:SetProperty(EFFECT_FLAG_IGNORE_RANGE+EFFECT_FLAG_IGNORE_IMMUNE)
	e1:SetCode(EFFECT_CANNOT_BE_EFFECT_TARGET)
	e1:SetRange(LOCATION_MZONE)
	e1:SetTarget(function(_,c) return c:IsSetCard(SET_LIGHTSWORN) and c:IsMonster() and c:IsFaceup() end)
	e1:SetValue(1)
	c:RegisterEffect(e1)
	--Send the top 2 cards of your Deck to the GY
	local e2=Effect.CreateEffect(c)
	e2:SetDescription(aux.Stringid(id,0))
	e2:SetCategory(CATEGORY_DECKDES)
	e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_F)
	e2:SetCode(EVENT_PHASE+PHASE_END)
	e2:SetRange(LOCATION_MZONE)
	e2:SetCondition(s.edcon(function(_,tp) return Duel.IsTurnPlayer(tp) end))
	e2:SetTarget(s.distg)
	e2:SetOperation(s.edop(function(_,tp) Duel.DiscardDeck(tp,2,REASON_EFFECT) end))
	c:RegisterEffect(e2)
end
s.listed_series={SET_LIGHTSWORN}
function s.distg(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	Duel.SetOperationInfo(0,CATEGORY_DECKDES,nil,0,tp,2)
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
